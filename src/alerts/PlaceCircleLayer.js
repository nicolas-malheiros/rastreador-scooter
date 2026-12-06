import { useEffect } from 'react';
import { useTheme } from '@mui/material/styles';
import turfCircle from '@turf/circle';
import { map } from '../map/core/MapView';
import useMapLayer from '../map/core/useMapLayer';

const emptyCollection = { type: 'FeatureCollection', features: [] };

// Prévia do Lugar sendo criado/editado: círculo + ponto central. Toque no mapa move o centro.
const PlaceCircleLayer = ({ center, radius, onMapClick }) => {
  const theme = useTheme();
  const color = theme.palette.primary.main;

  useMapLayer({
    layers: [
      {
        key: 'fill',
        type: 'fill',
        filter: ['==', '$type', 'Polygon'],
        paint: { 'fill-color': color, 'fill-opacity': 0.18 },
      },
      {
        key: 'line',
        type: 'line',
        filter: ['==', '$type', 'Polygon'],
        paint: { 'line-color': color, 'line-width': 2 },
      },
      {
        key: 'center',
        type: 'circle',
        filter: ['==', '$type', 'Point'],
        paint: {
          'circle-radius': 7,
          'circle-color': color,
          'circle-stroke-color': theme.palette.background.paper,
          'circle-stroke-width': 3,
        },
      },
    ],
    layersDeps: [color, theme.palette.background.paper],
    data: center
      ? {
          type: 'FeatureCollection',
          features: [
            turfCircle([center.longitude, center.latitude], radius, {
              steps: 64,
              units: 'meters',
            }),
            {
              type: 'Feature',
              geometry: { type: 'Point', coordinates: [center.longitude, center.latitude] },
              properties: {},
            },
          ],
        }
      : emptyCollection,
    dataDeps: [center?.latitude, center?.longitude, radius],
  });

  useEffect(() => {
    if (!onMapClick) return undefined;
    const listener = (event) =>
      onMapClick({ latitude: event.lngLat.lat, longitude: event.lngLat.lng });
    map.on('click', listener);
    map.getCanvas().style.cursor = 'crosshair';
    return () => {
      map.off('click', listener);
      map.getCanvas().style.cursor = '';
    };
  }, [onMapClick]);

  return null;
};

export default PlaceCircleLayer;
