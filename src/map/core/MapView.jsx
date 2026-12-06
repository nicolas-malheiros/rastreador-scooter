import 'maplibre-gl/dist/maplibre-gl.css';
import * as maplibregl from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { googleProtocol } from 'maplibre-google-maps';
import { Protocol } from 'pmtiles';
import { useRef, useLayoutEffect, useEffect, useState } from 'react';
import { useTheme } from '@mui/material';
import MapSwitcher from '../control/MapSwitcher';
import { useAttributePreference } from '../../common/util/preferences';
import { mapImages } from './preloadImages';
import { AUTO_MAP_STYLE } from './useMapStyles';
import useMapStyleSelection from './useMapStyleSelection';
import { useAsyncTask } from '../../reactHelper';
import { useTranslation } from '../../common/components/LocalizationProvider';
import applyMapLocale from './mapLocale';

const element = document.createElement('div');
element.style.width = '100%';
element.style.height = '100%';
element.style.boxSizing = 'initial';

maplibregl.setWorkerUrl(maplibreWorkerUrl);
maplibregl.addProtocol('google', googleProtocol);
maplibregl.addProtocol('pmtiles', new Protocol().tile);

export const map = new maplibregl.Map({
  container: element,
  attributionControl: false,
});

// Imagens geradas sob demanda (ex.: marcadores avatar). Cada resolvedor devolve true se tratou o
// id. O que ninguém trata e não é uma imagem nossa (ícone que falta no sprite do estilo, como
// "gate" no OpenFreeMap) vira uma imagem vazia, sem aviso no console.
const imageResolvers = new Set();

export const addImageResolver = (resolver) => {
  imageResolvers.add(resolver);
  return () => imageResolvers.delete(resolver);
};

const EMPTY_IMAGE = { width: 1, height: 1, data: new Uint8Array(4) };

map.setMissingStyleImageResolver((id) => {
  if ([...imageResolvers].some((resolver) => resolver(id))) return;
  if (!mapImages[id] && !map.hasImage(id)) {
    map.addImage(id, EMPTY_IMAGE);
  }
});

let ready = false;
const readyListeners = new Set();

const addReadyListener = (listener) => {
  readyListeners.add(listener);
  listener(ready);
};

const removeReadyListener = (listener) => {
  readyListeners.delete(listener);
};

const updateReadyValue = (value) => {
  ready = value;
  readyListeners.forEach((listener) => listener(value));
};

export const useMapReady = () => {
  const [mapReady, setMapReady] = useState(false);

  useEffect(() => {
    const listener = (value) => setMapReady(value);
    addReadyListener(listener);
    return () => {
      removeReadyListener(listener);
    };
  }, []);

  return mapReady;
};

const initMap = async () => {
  if (ready) return;
  if (!map.hasImage('background')) {
    Object.entries(mapImages).forEach(([key, value]) => {
      map.addImage(key, value, {
        pixelRatio: window.devicePixelRatio,
      });
    });
  }
};

// Rótulos em português nos estilos OpenFreeMap (nome pt, depois latino, depois o local) e sem os
// escudos de rodovia, que poluem o mapa do cliente e geram avisos de expressão no console.
const LOCALIZED_NAME = ['coalesce', ['get', 'name:pt'], ['get', 'name:latin'], ['get', 'name']];

const localizeStyle = (_, next) => ({
  ...next,
  layers: next.layers
    .filter((layer) => !layer.id.includes('shield'))
    .map((layer) => {
      const field = layer.layout?.['text-field'];
      if (!field) return layer;
      const json = JSON.stringify(field);
      if (!json.includes('name') || /ref|housenumber/.test(json)) return layer;
      return { ...layer, layout: { ...layer.layout, 'text-field': LOCALIZED_NAME } };
    }),
});

const isOpenFreeMap = (style) =>
  typeof style.style === 'string' && style.style.startsWith('https://tiles.openfreemap.org');

// `minimal`: sem zoom/bússola nem seletor de camadas nativos (a home desenha os próprios botões).
// `hidden`: mantém o mapa invisível sobre o fundo do tema (ex.: antes da câmera inicial).
const MapView = ({ children, minimal, hidden }) => {
  const theme = useTheme();
  const t = useTranslation();

  const containerRef = useRef(null);

  const mapReady = useMapReady();

  const { styles, selectedId, resolvedStyle, setSelectedId } = useMapStyleSelection();
  const maxZoom = useAttributePreference('web.maxZoom');

  useEffect(() => {
    if (!resolvedStyle) {
      setSelectedId(AUTO_MAP_STYLE);
    }
  }, [resolvedStyle, setSelectedId]);

  // Antes dos efeitos que adicionam controles (os de layout rodam primeiro).
  useLayoutEffect(() => {
    applyMapLocale(map, t);
  }, [t]);

  useAsyncTask(async () => {
    if (theme.direction === 'rtl') {
      maplibregl.setRTLTextPlugin('/mapbox-gl-rtl-text.js');
    }
  }, [theme.direction]);

  useEffect(() => {
    const attribution = new maplibregl.AttributionControl({ compact: true });
    map.addControl(attribution, theme.direction === 'rtl' ? 'bottom-left' : 'bottom-right');
    if (minimal) {
      return () => map.removeControl(attribution);
    }
    const navigation = new maplibregl.NavigationControl();
    map.addControl(navigation, theme.direction === 'rtl' ? 'top-left' : 'top-right');
    return () => {
      map.removeControl(navigation);
      map.removeControl(attribution);
    };
  }, [theme.direction, minimal, t]);

  useEffect(() => {
    if (maxZoom) {
      map.setMaxZoom(maxZoom);
    }
  }, [maxZoom]);

  useEffect(() => {
    const style = resolvedStyle;
    if (!style) {
      return undefined;
    }
    updateReadyValue(false);
    map.coordinateSystem = style.coordinateSystem;
    map.setStyle(style.style, {
      diff: false,
      ...(isOpenFreeMap(style) ? { transformStyle: localizeStyle } : {}),
    });
    map.setTransformRequest(style.transformRequest);
    let timeoutId;
    const waiting = () => {
      if (!map.loaded()) {
        timeoutId = setTimeout(waiting, 33);
      } else {
        initMap();
        updateReadyValue(true);
      }
    };
    map.once('styledata', waiting);
    return () => clearTimeout(timeoutId);
  }, [resolvedStyle]);

  useLayoutEffect(() => {
    const currentEl = containerRef.current;
    currentEl.appendChild(element);
    map.resize();
    return () => {
      currentEl.removeChild(element);
    };
  }, [containerRef]);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        backgroundColor: theme.malveon.surface.background,
      }}
    >
      <div
        ref={containerRef}
        style={{
          width: '100%',
          height: '100%',
          // Enquanto o estilo e os tiles carregam, mostra só o fundo do tema (sem a "tela bege").
          opacity: mapReady && !hidden ? 1 : 0,
          transition: 'opacity 250ms ease-out',
        }}
      >
        {!minimal && (
          <MapSwitcher styles={styles} selectedId={selectedId} onSelect={setSelectedId} />
        )}
        {mapReady && children}
      </div>
    </div>
  );
};

export default MapView;
