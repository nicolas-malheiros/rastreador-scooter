import { useEffect } from 'react';
import { map, useMapReady } from './core/MapView';

const CORNERS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];

const cornerElements = () =>
  CORNERS.map((corner) => [corner, document.querySelector(`.maplibregl-ctrl-${corner}`)]);

// Área do mapa coberta por sheet, painel ou barras ({ top, right, bottom, left } em px). O centro
// da câmera e os controles nativos (atribuição) passam a ficar na parte visível. Mudanças em
// sequência (sheet sendo arrastado) são agrupadas num quadro e aplicadas com transição curta.
const MapPadding = ({ top = 0, right = 0, bottom = 0, left = 0 }) => {
  const mapReady = useMapReady();

  useEffect(() => {
    if (!mapReady) return undefined;
    const padding = { top, right, bottom, left };
    const frame = requestAnimationFrame(() => {
      if (map.isMoving()) {
        map.setPadding(padding);
      } else {
        map.easeTo({ padding, duration: 250 });
      }
      cornerElements().forEach(([corner, element]) => {
        if (!element) return;
        const [vertical, horizontal] = corner.split('-');
        element.style[vertical] = `${padding[vertical]}px`;
        element.style[horizontal] = `${padding[horizontal]}px`;
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [mapReady, top, right, bottom, left]);

  useEffect(
    () => () => {
      map.setPadding({ top: 0, right: 0, bottom: 0, left: 0 });
      cornerElements().forEach(([corner, element]) => {
        if (!element) return;
        const [vertical, horizontal] = corner.split('-');
        element.style[vertical] = '';
        element.style[horizontal] = '';
      });
    },
    [],
  );

  return null;
};

export default MapPadding;
