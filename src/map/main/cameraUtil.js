import * as maplibregl from 'maplibre-gl';
import { map } from '../core/MapView';
import { toMapCoordinates } from '../core/mapUtil';

// Zoom de rua usado ao focar uma scooter.
export const HOME_ZOOM = 15;
const FLY_DURATION = 900;
const BOUNDS_PADDING = 64;

export const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const resolveDuration = (duration) => (prefersReducedMotion() ? 0 : (duration ?? FLY_DURATION));

// Voo suave até a posição. O padding do mapa (sheet/painel) já entra no cálculo do centro.
export const focusPosition = (position, { duration } = {}) => {
  const options = {
    center: toMapCoordinates(position.longitude, position.latitude),
    zoom: Math.max(map.getZoom(), HOME_ZOOM),
  };
  const resolved = resolveDuration(duration);
  if (resolved === 0) {
    map.jumpTo(options);
  } else {
    map.flyTo({ ...options, duration: resolved, essential: true });
  }
};

// Segue a scooter em movimento sem mudar o zoom.
export const followPosition = (position) => {
  map.easeTo({
    center: toMapCoordinates(position.longitude, position.latitude),
    duration: resolveDuration(800),
  });
};

// Enquadra todas as posições (1 posição = foco com zoom de rua).
export const fitPositions = (positions, { duration } = {}) => {
  if (!positions.length) return;
  if (positions.length === 1) {
    focusPosition(positions[0], { duration });
    return;
  }
  const coordinates = positions.map((item) => toMapCoordinates(item.longitude, item.latitude));
  const bounds = coordinates.reduce(
    (result, item) => result.extend(item),
    new maplibregl.LngLatBounds(coordinates[0], coordinates[0]),
  );
  map.fitBounds(bounds, {
    padding: BOUNDS_PADDING,
    maxZoom: HOME_ZOOM,
    duration: resolveDuration(duration),
  });
};
