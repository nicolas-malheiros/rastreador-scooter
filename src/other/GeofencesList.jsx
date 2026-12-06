import { useSelector } from 'react-redux';
import PlaceIcon from '@mui/icons-material/PlaceOutlined';
import { useTranslation } from '../common/components/LocalizationProvider';
import { formatDistance } from '../common/util/format';
import { ListCard, ListRow } from '../account/components/ListCard';
import { parseCircle } from '../alerts/placeArea';

export const usePlaces = () =>
  Object.values(useSelector((state) => state.geofences.items)).sort((a, b) =>
    (a.name || '').localeCompare(b.name || ''),
  );

// Lista dos Lugares (cercas do Traccar) com o raio de cada um. Usada em Alertas e no mapa de Lugares.
const GeofencesList = ({ places, onSelect, title }) => {
  const t = useTranslation();

  const describe = (place) => {
    const circle = parseCircle(place.area);
    return circle
      ? t('alertsPlaceRadius').replace('{radius}', formatDistance(circle.radius))
      : t('alertsPlaceDrawn');
  };

  return (
    <ListCard title={title}>
      {places.map((place) => (
        <ListRow
          key={place.id}
          icon={<PlaceIcon />}
          title={place.name}
          description={describe(place)}
          onClick={onSelect ? () => onSelect(place) : undefined}
        />
      ))}
    </ListCard>
  );
};

export default GeofencesList;
