import { useCallback, useEffect, useState } from 'react';
import { useTheme } from '@mui/material/styles';
import { addImageResolver, map } from '../core/MapView';
import useMapLayer from '../core/useMapLayer';
import { findFonts, toMapCoordinates } from '../core/mapUtil';
import {
  arrowImageId,
  avatarIconsLoaded,
  avatarImageId,
  avatarRadius,
  pillImageId,
  preloadAvatarIcons,
  provideAvatarImage,
  setAvatarPalette,
} from './avatarImages';

const PULSE_MS = 1800;
const PULSE_GROW = 22;
const PULSE_OPACITY = 0.4;
const NAME_TEXT_SIZE = 12;
const NAME_GAP = 6;
const ARROW_GAP = 7;

const radiusBySelection = (select) => [
  'case',
  ['get', 'selected'],
  select(avatarRadius(true)),
  select(avatarRadius(false)),
];

const pulseBaseRadius = radiusBySelection((radius) => radius);

const onMouseEnter = () => (map.getCanvas().style.cursor = 'pointer');
const onMouseLeave = () => (map.getCanvas().style.cursor = '');

// Marcadores da home: avatar circular com anel de status, pulso em movimento, seta de direção e
// pílula de nome. `markers`: [{ deviceId, latitude, longitude, course, status, name, iconKey,
// selected }], com `status` de getVehicleStatus (o mesmo do sheet e da fileira de avatares).
const MapAvatarMarkers = ({ markers, showNames, onClick }) => {
  const { malveon } = useTheme();
  const { mode } = malveon;

  useEffect(() => {
    setAvatarPalette(malveon);
  }, [malveon]);

  useEffect(() => addImageResolver((imageId) => provideAvatarImage(map, imageId)), []);

  const iconKeys = [...new Set(markers.map((marker) => marker.iconKey))].sort();
  const iconKeysString = iconKeys.join(',');
  const [iconsVersion, setIconsVersion] = useState(0);
  const iconsReady = avatarIconsLoaded(iconKeys);

  useEffect(() => {
    if (!iconsReady) {
      preloadAvatarIcons(iconKeysString.split(',')).then(() =>
        setIconsVersion((version) => version + 1),
      );
    }
  }, [iconsReady, iconKeysString]);

  const onMarkerClick = useCallback(
    (event) => {
      event.preventDefault();
      onClick?.(event.features[0].properties.deviceId);
    },
    [onClick],
  );

  const layers = [
    {
      key: 'pulse',
      type: 'circle',
      filter: ['==', ['get', 'status'], 'moving'],
      paint: {
        'circle-color': malveon.status.moving,
        'circle-radius': pulseBaseRadius,
        'circle-opacity': PULSE_OPACITY,
      },
    },
  ];

  if (showNames) {
    layers.push({
      key: 'name',
      type: 'symbol',
      layout: {
        'icon-image': pillImageId(mode),
        'icon-text-fit': 'both',
        'icon-text-fit-padding': [3, 9, 3, 9],
        'icon-allow-overlap': true,
        'text-field': ['get', 'name'],
        'text-font': findFonts(map, 'bold'),
        'text-size': NAME_TEXT_SIZE,
        'text-max-width': 12,
        'text-anchor': 'top',
        'text-offset': radiusBySelection((radius) => [
          'literal',
          [0, (radius + NAME_GAP) / NAME_TEXT_SIZE],
        ]),
        'text-allow-overlap': true,
        'symbol-sort-key': ['get', 'sort'],
      },
      paint: { 'text-color': malveon.surface.textPrimary },
    });
  }

  layers.push(
    {
      key: 'avatar',
      type: 'symbol',
      layout: {
        'icon-image': ['get', 'image'],
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
        'symbol-sort-key': ['get', 'sort'],
      },
      on: { mouseenter: onMouseEnter, mouseleave: onMouseLeave, click: onMarkerClick },
    },
    {
      key: 'arrow',
      type: 'symbol',
      filter: ['==', ['get', 'direction'], true],
      layout: {
        'icon-image': ['get', 'arrow'],
        'icon-rotate': ['get', 'rotation'],
        'icon-rotation-alignment': 'map',
        'icon-offset': radiusBySelection((radius) => ['literal', [0, -(radius + ARROW_GAP)]]),
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
        'symbol-sort-key': ['get', 'sort'],
      },
    },
  );

  const features = iconsReady
    ? markers.map((marker) => ({
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: toMapCoordinates(marker.longitude, marker.latitude),
        },
        properties: {
          deviceId: marker.deviceId,
          image: avatarImageId(marker.iconKey, marker.status, marker.selected, mode),
          arrow: arrowImageId(marker.status, mode),
          status: marker.status,
          selected: Boolean(marker.selected),
          direction: marker.status === 'moving' && marker.course != null,
          rotation: marker.course || 0,
          name: marker.name || '',
          sort: (marker.selected ? 10 : 0) + (marker.status === 'moving' ? 1 : 0),
        },
      }))
    : [];

  const id = useMapLayer({
    layers,
    layersDeps: [
      mode,
      showNames,
      onMarkerClick,
      malveon.status.moving,
      malveon.surface.textPrimary,
    ],
    data: { type: 'FeatureCollection', features },
    dataDeps: [markers, mode, iconsReady, iconsVersion],
  });

  const anyMoving = markers.some((marker) => marker.status === 'moving');

  // Pulso: anima o raio e a opacidade da camada de círculo (~30 fps) enquanto alguém se move.
  useEffect(() => {
    if (!anyMoving) return undefined;
    const layerId = `${id}-pulse`;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      if (map.getLayer(layerId)) {
        map.setPaintProperty(layerId, 'circle-radius', ['+', pulseBaseRadius, PULSE_GROW / 2]);
        map.setPaintProperty(layerId, 'circle-opacity', PULSE_OPACITY / 2);
      }
      return undefined;
    }
    let frame;
    let last = 0;
    const tick = (now) => {
      frame = requestAnimationFrame(tick);
      if (now - last < 33 || !map.getLayer(layerId)) return;
      last = now;
      const progress = (now % PULSE_MS) / PULSE_MS;
      map.setPaintProperty(layerId, 'circle-radius', ['+', pulseBaseRadius, progress * PULSE_GROW]);
      map.setPaintProperty(layerId, 'circle-opacity', PULSE_OPACITY * (1 - progress));
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [id, anyMoving, mode]);

  return null;
};

export default MapAvatarMarkers;
