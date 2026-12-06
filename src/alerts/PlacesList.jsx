import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Button } from '@mui/material';
import PlaceIcon from '@mui/icons-material/PlaceOutlined';
import AddIcon from '@mui/icons-material/Add';
import EmptyState from '../common/components/EmptyState';
import { useTranslation } from '../common/components/LocalizationProvider';
import { useRestriction } from '../common/util/permissions';
import { formatDistance } from '../common/util/format';
import { ListCard, ListRow } from '../account/components/ListCard';
import { parseCircle } from './placeArea';

// Lugares (cercas do Traccar) na aba Alertas. Criar/editar abre o mapa em /geofences.
const PlacesList = () => {
  const t = useTranslation();
  const navigate = useNavigate();
  const readonly = useRestriction('readonly');
  const places = Object.values(useSelector((state) => state.geofences.items)).sort((a, b) =>
    (a.name || '').localeCompare(b.name || ''),
  );

  const describe = (place) => {
    const circle = parseCircle(place.area);
    return circle
      ? t('alertsPlaceRadius').replace('{radius}', formatDistance(circle.radius))
      : t('alertsPlaceDrawn');
  };

  const addButton = !readonly && (
    <Button
      variant="contained"
      disableElevation
      fullWidth
      startIcon={<AddIcon />}
      onClick={() => navigate('/geofences?new=1')}
      sx={{ minHeight: 48, mb: 3 }}
    >
      {t('sharedCreateGeofence')}
    </Button>
  );

  if (!places.length) {
    return (
      <EmptyState
        icon={<PlaceIcon />}
        title={t('alertsPlacesEmptyTitle')}
        description={t('alertsPlacesEmptyText')}
        actionLabel={readonly ? undefined : t('sharedCreateGeofence')}
        onAction={() => navigate('/geofences?new=1')}
        sx={{ minHeight: 'auto', py: 8 }}
      />
    );
  }

  return (
    <>
      {addButton}
      <ListCard title={t('sharedGeofences')}>
        {places.map((place) => (
          <ListRow
            key={place.id}
            icon={<PlaceIcon />}
            title={place.name}
            description={describe(place)}
            onClick={() => navigate(`/geofences?id=${place.id}`)}
          />
        ))}
      </ListCard>
    </>
  );
};

export default PlacesList;
