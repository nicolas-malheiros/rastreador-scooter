import { useNavigate } from 'react-router-dom';
import { Button } from '@mui/material';
import PlaceIcon from '@mui/icons-material/PlaceOutlined';
import AddIcon from '@mui/icons-material/Add';
import EmptyState from '../common/components/EmptyState';
import { useTranslation } from '../common/components/LocalizationProvider';
import { useRestriction } from '../common/util/permissions';
import GeofencesList, { usePlaces } from '../other/GeofencesList';

// Lugares na aba Alertas. Criar/editar abre o mapa de Lugares (/geofences).
const PlacesList = () => {
  const t = useTranslation();
  const navigate = useNavigate();
  const readonly = useRestriction('readonly');
  const places = usePlaces();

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
      {!readonly && (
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
      )}
      <GeofencesList
        title={t('sharedGeofences')}
        places={places}
        onSelect={(place) => navigate(`/geofences?id=${place.id}`)}
      />
    </>
  );
};

export default PlacesList;
