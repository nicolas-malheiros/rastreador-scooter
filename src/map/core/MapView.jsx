import 'maplibre-gl/dist/maplibre-gl.css';
import * as maplibregl from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { googleProtocol } from 'maplibre-google-maps';
import { Protocol } from 'pmtiles';
import { useRef, useLayoutEffect, useEffect, useState, useMemo } from 'react';
import { useTheme } from '@mui/material';
import MapSwitcher from '../control/MapSwitcher';
import { useAttributePreference, usePreference } from '../../common/util/preferences';
import usePersistedState from '../../common/util/usePersistedState';
import { useTranslation } from '../../common/components/LocalizationProvider';
import { mapImages } from './preloadImages';
import useMapStyles, {
  AUTO_MAP_STYLE,
  DARK_MAP_STYLE,
  DEFAULT_ACTIVE_MAP_STYLES,
  LIGHT_MAP_STYLE,
} from './useMapStyles';
import { useAsyncTask } from '../../reactHelper';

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

const MapView = ({ children }) => {
  const theme = useTheme();
  const t = useTranslation();

  const containerRef = useRef(null);

  const mapReady = useMapReady();

  const mapStyles = useMapStyles();
  const activeMapStyles = useAttributePreference('activeMapStyles', DEFAULT_ACTIVE_MAP_STYLES);
  const [selectedStyleId, setSelectedStyleId] = usePersistedState(
    'selectedMapStyle',
    usePreference('map', AUTO_MAP_STYLE),
  );
  const maxZoom = useAttributePreference('web.maxZoom');

  const styles = useMemo(() => {
    const activeIds = activeMapStyles.split(',');
    const filtered = mapStyles.filter((s) => s.available && activeIds.includes(s.id));
    return filtered.length
      ? filtered
      : mapStyles.filter((s) => s.id === LIGHT_MAP_STYLE || s.id === DARK_MAP_STYLE);
  }, [mapStyles, activeMapStyles]);

  const switcherStyles = useMemo(
    () => [{ id: AUTO_MAP_STYLE, title: t('mapStyleAutomatic') }, ...styles],
    [styles, t],
  );

  const themeStyleId = theme.palette.mode === 'dark' ? DARK_MAP_STYLE : LIGHT_MAP_STYLE;
  const resolvedStyle =
    selectedStyleId === AUTO_MAP_STYLE
      ? styles.find((s) => s.id === themeStyleId) || styles[0]
      : styles.find((s) => s.id === selectedStyleId);

  useEffect(() => {
    if (!resolvedStyle) {
      setSelectedStyleId(AUTO_MAP_STYLE);
    }
  }, [resolvedStyle, setSelectedStyleId]);

  useAsyncTask(async () => {
    if (theme.direction === 'rtl') {
      maplibregl.setRTLTextPlugin('/mapbox-gl-rtl-text.js');
    }
  }, [theme.direction]);

  useEffect(() => {
    const attribution = new maplibregl.AttributionControl({ compact: true });
    const navigation = new maplibregl.NavigationControl();
    map.addControl(attribution, theme.direction === 'rtl' ? 'bottom-left' : 'bottom-right');
    map.addControl(navigation, theme.direction === 'rtl' ? 'top-left' : 'top-right');
    return () => {
      map.removeControl(navigation);
      map.removeControl(attribution);
    };
  }, [theme.direction]);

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
    map.setStyle(style.style, { diff: false });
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
    <div style={{ width: '100%', height: '100%' }} ref={containerRef}>
      <MapSwitcher
        styles={switcherStyles}
        selectedId={resolvedStyle ? selectedStyleId : AUTO_MAP_STYLE}
        onSelect={setSelectedStyleId}
      />
      {mapReady && children}
    </div>
  );
};

export default MapView;
