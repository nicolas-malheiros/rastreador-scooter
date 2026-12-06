import { useTheme } from '@mui/material/styles';
import useMapLayer from '../core/useMapLayer';
import { toMapCoordinates } from '../core/mapUtil';

// Ponto azul da localização do aparelho (de useUserLocation).
const MapUserLocation = ({ location }) => {
  const theme = useTheme();

  useMapLayer({
    layers: [
      {
        type: 'circle',
        paint: {
          'circle-radius': 7,
          'circle-color': theme.palette.info.main,
          'circle-stroke-width': 3,
          'circle-stroke-color': theme.malveon.surfaces.light.paper,
        },
      },
    ],
    layersDeps: [theme.palette.info.main],
    data: {
      type: 'FeatureCollection',
      features: location
        ? [
            {
              type: 'Feature',
              geometry: {
                type: 'Point',
                coordinates: toMapCoordinates(location.longitude, location.latitude),
              },
              properties: {},
            },
          ]
        : [],
    },
    dataDeps: [location],
  });

  return null;
};

export default MapUserLocation;
