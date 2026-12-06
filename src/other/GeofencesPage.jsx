import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router-dom';
import * as maplibregl from 'maplibre-gl';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
  Link,
  Paper,
  Slider,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import AddIcon from '@mui/icons-material/Add';
import PlaceIcon from '@mui/icons-material/PlaceOutlined';
import MapView, { map } from '../map/core/MapView';
import MapGeofence from '../map/MapGeofence';
import MapCurrentLocation from '../map/MapCurrentLocation';
import { geofenceToFeature } from '../map/core/mapUtil';
import BackIcon from '../common/components/BackIcon';
import EmptyState from '../common/components/EmptyState';
import { useTranslation } from '../common/components/LocalizationProvider';
import { useAdministrator, useRestriction } from '../common/util/permissions';
import { formatDistance } from '../common/util/format';
import fetchOrThrow from '../common/util/fetchOrThrow';
import { useCatch } from '../reactHelper';
import { geofencesActions } from '../store';
import PlaceCircleLayer from '../alerts/PlaceCircleLayer';
import {
  circleArea,
  DEFAULT_RADIUS,
  MAX_RADIUS,
  MIN_RADIUS,
  parseCircle,
} from '../alerts/placeArea';
import GeofencesList, { usePlaces } from './GeofencesList';

const PANEL_WIDTH = 380;

const zoomForRadius = (radius) => Math.max(11, Math.min(17, 16.2 - Math.log2(radius / 100)));

// Enquadra uma lista de coordenadas [lng, lat] (nunca o mapa-múndi).
const fitCoordinates = (coordinates, maxZoom = 16) => {
  if (!coordinates.length) return;
  const bounds = coordinates.reduce(
    (result, point) => result.extend(point),
    new maplibregl.LngLatBounds(coordinates[0], coordinates[0]),
  );
  map.fitBounds(bounds, { padding: 48, maxZoom, duration: 0 });
};

const featureCoordinates = (feature) => {
  const { geometry } = feature;
  if (geometry.type === 'Polygon') return geometry.coordinates.flat();
  if (geometry.type === 'LineString') return geometry.coordinates;
  if (geometry.type === 'Point') return [geometry.coordinates];
  return [];
};

// Câmera da lista: todos os Lugares; sem Lugares, a scooter.
const ListCamera = ({ places, positions }) => {
  const theme = useTheme();
  useEffect(() => {
    const coordinates = places.flatMap((place) =>
      featureCoordinates(geofenceToFeature(theme, place)),
    );
    if (coordinates.length) {
      fitCoordinates(coordinates);
    } else {
      fitCoordinates(
        positions.map((it) => [it.longitude, it.latitude]),
        15,
      );
    }
    // só ao entrar na lista
    // eslint-disable-next-line @eslint-react/exhaustive-deps
  }, []);
  return null;
};

const PlaceEditor = ({ place, center, radius, setRadius, onDone }) => {
  const t = useTranslation();
  const theme = useTheme();
  const dispatch = useDispatch();
  const admin = useAdministrator();

  const circle = place ? parseCircle(place.area) : null;
  const drawn = Boolean(place && !circle);

  const [name, setName] = useState(place?.name || '');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (drawn) {
      fitCoordinates(featureCoordinates(geofenceToFeature(theme, place)));
    } else if (center) {
      map.jumpTo({ center: [center.longitude, center.latitude], zoom: zoomForRadius(radius) });
    }
    // só ao abrir o editor
    // eslint-disable-next-line @eslint-react/exhaustive-deps
  }, []);

  const handleSave = useCatch(async () => {
    setSaving(true);
    try {
      const area = drawn ? place.area : circleArea({ ...center, radius });
      const body = place ? { ...place, name: name.trim(), area } : { name: name.trim(), area };
      const response = await fetchOrThrow(place ? `/api/geofences/${place.id}` : '/api/geofences', {
        method: place ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      dispatch(geofencesActions.update([await response.json()]));
      onDone();
    } finally {
      setSaving(false);
    }
  });

  const handleDelete = useCatch(async () => {
    await fetchOrThrow(`/api/geofences/${place.id}`, { method: 'DELETE' });
    const response = await fetchOrThrow('/api/geofences');
    dispatch(geofencesActions.refresh(await response.json()));
    onDone();
  });

  return (
    <>
      <Stack spacing={2.5}>
        <TextField
          label={t('geofenceName')}
          placeholder={t('alertsPlaceNameHint')}
          value={name}
          onChange={(event) => setName(event.target.value)}
          size="medium"
          autoFocus={!place}
          fullWidth
        />
        {drawn ? (
          <Typography variant="body2" color="text.secondary">
            {t('alertsPlaceDrawnText')}
          </Typography>
        ) : (
          <Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
              <Typography id="place-radius" sx={{ fontWeight: 500 }}>
                {t('alertsPlaceRadiusLabel')}
              </Typography>
              <Typography color="text.secondary">{formatDistance(radius)}</Typography>
            </Box>
            <Slider
              aria-labelledby="place-radius"
              value={radius}
              min={MIN_RADIUS}
              max={MAX_RADIUS}
              step={10}
              onChange={(event, value) => setRadius(value)}
              onChangeCommitted={() =>
                center &&
                map.easeTo({
                  center: [center.longitude, center.latitude],
                  zoom: zoomForRadius(radius),
                })
              }
            />
            <Typography variant="body2" color="text.secondary">
              {t('alertsPlaceTapHint')}
            </Typography>
          </Box>
        )}
        <Stack direction="row" spacing={1.5}>
          <Button fullWidth onClick={onDone} sx={{ minHeight: 48 }}>
            {t('sharedCancel')}
          </Button>
          <Button
            fullWidth
            variant="contained"
            disableElevation
            onClick={handleSave}
            disabled={!name.trim() || !center || saving}
            sx={{ minHeight: 48 }}
          >
            {t('geofenceSave')}
          </Button>
        </Stack>
        {place && (
          <Button color="error" onClick={() => setConfirmDelete(true)}>
            {t('alertsPlaceDelete')}
          </Button>
        )}
        {place && admin && (
          <Link
            component={RouterLink}
            to={`/settings/geofence/${place.id}`}
            variant="body2"
            sx={{ textAlign: 'center' }}
          >
            {t('alertsPlaceAdvanced')}
          </Link>
        )}
      </Stack>
      <Dialog open={confirmDelete} onClose={() => setConfirmDelete(false)}>
        <DialogTitle>{t('alertsPlaceDeleteTitle')}</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {t('alertsPlaceDeleteText').replace('{name}', place?.name || '')}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmDelete(false)}>{t('sharedCancel')}</Button>
          <Button color="error" onClick={handleDelete}>
            {t('alertsPlaceDelete')}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

// Lugares (cercas): lista + mapa. Criar/editar = nome + toque no mapa + raio.
// ?new=1 abre a criação; ?id=X abre a edição (links vindos de Alertas e do sheet).
const GeofencesPage = () => {
  const t = useTranslation();
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up('md'));
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const readonly = useRestriction('readonly');

  const places = usePlaces();
  const geofences = useSelector((state) => state.geofences.items);
  const positions = useSelector((state) => state.session.positions);
  const selectedDeviceId = useSelector((state) => state.devices.selectedId);

  const editingId = searchParams.get('id');
  const creating = searchParams.has('new') && !readonly;
  const place = editingId ? geofences[editingId] : null;
  const editing = creating || Boolean(place);

  const server = useSelector((state) => state.session.server);

  // centro inicial de um Lugar novo: a scooter; senão a posição padrão do servidor; senão o mapa
  const startPosition = positions[selectedDeviceId] || Object.values(positions)[0];
  let startCenter = null;
  if (startPosition) {
    startCenter = { latitude: startPosition.latitude, longitude: startPosition.longitude };
  } else if (server.latitude || server.longitude) {
    startCenter = { latitude: server.latitude, longitude: server.longitude };
  }

  // centro e raio do Lugar em edição (o círculo é desenhado dentro do mapa)
  const editKey = creating ? 'new' : place ? String(place.id) : null;
  const [geometry, setGeometry] = useState({ key: null });
  if (geometry.key !== editKey) {
    const circle = place ? parseCircle(place.area) : null;
    let center = circle;
    if (!place) {
      const { lat, lng } = map.getCenter();
      center = startCenter || { latitude: lat, longitude: lng };
    }
    setGeometry({
      key: editKey,
      center,
      radius: circle?.radius || DEFAULT_RADIUS,
      drawn: place && !circle,
      // centro provisório (ainda sem a posição da scooter): troca quando ela chegar
      auto: !place && !startCenter,
    });
  }

  const startLatitude = startCenter?.latitude;
  const startLongitude = startCenter?.longitude;
  useEffect(() => {
    if (startLatitude == null) return;
    setGeometry((previous) => {
      if (previous.key !== 'new' || !previous.auto) return previous;
      map.jumpTo({ center: [startLongitude, startLatitude], zoom: zoomForRadius(previous.radius) });
      return {
        ...previous,
        auto: false,
        center: { latitude: startLatitude, longitude: startLongitude },
      };
    });
  }, [startLatitude, startLongitude]);

  // sem scooter nem posição do servidor: tenta a localização do aparelho (uma vez)
  const hasDevices = useSelector((state) => Object.keys(state.devices.items).length > 0);
  const needsLocation = creating && !startCenter && !hasDevices;
  useEffect(() => {
    if (!needsLocation || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const center = { latitude: coords.latitude, longitude: coords.longitude };
        setGeometry((previous) =>
          previous.key === 'new' && previous.auto ? { ...previous, auto: false, center } : previous,
        );
        map.jumpTo({
          center: [center.longitude, center.latitude],
          zoom: zoomForRadius(DEFAULT_RADIUS),
        });
      },
      () => {},
      { timeout: 8000, maximumAge: 600000 },
    );
  }, [needsLocation]);

  const closeEditor = () => setSearchParams({}, { replace: true });
  const goBack = () => {
    if (editing) closeEditor();
    else if (window.history.state?.idx > 0) navigate(-1);
    else navigate('/');
  };

  let title = t('sharedGeofences');
  if (creating) title = t('sharedCreateGeofence');
  else if (place) title = t('alertsPlaceEdit');

  let panel;
  if (editing) {
    panel = (
      <PlaceEditor
        key={editingId || 'new'}
        place={place}
        center={geometry.center}
        radius={geometry.radius}
        setRadius={(radius) => setGeometry({ ...geometry, radius })}
        onDone={closeEditor}
      />
    );
  } else if (places.length) {
    panel = (
      <>
        {!readonly && (
          <Button
            variant="contained"
            disableElevation
            fullWidth
            startIcon={<AddIcon />}
            onClick={() => setSearchParams({ new: '1' }, { replace: true })}
            sx={{ minHeight: 48, mb: 2 }}
          >
            {t('sharedCreateGeofence')}
          </Button>
        )}
        <GeofencesList
          places={places}
          onSelect={
            readonly
              ? undefined
              : (item) => setSearchParams({ id: String(item.id) }, { replace: true })
          }
        />
      </>
    );
  } else {
    panel = (
      <EmptyState
        icon={<PlaceIcon />}
        title={t('alertsPlacesEmptyTitle')}
        description={t('alertsPlacesEmptyText')}
        actionLabel={readonly ? undefined : t('sharedCreateGeofence')}
        onAction={() => setSearchParams({ new: '1' }, { replace: true })}
        sx={{ minHeight: 'auto', py: 4 }}
      />
    );
  }

  const header = (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2, minWidth: 0 }}>
      <IconButton edge="start" onClick={goBack} aria-label={t('accountBack')}>
        <BackIcon />
      </IconButton>
      <Typography
        component="h1"
        noWrap
        sx={{
          fontSize: theme.malveon.typography.size.lg,
          fontWeight: theme.malveon.typography.weight.bold,
        }}
      >
        {title}
      </Typography>
    </Box>
  );

  return (
    <Box
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: desktop ? 'row' : 'column-reverse',
        minWidth: 0,
        overflow: 'hidden',
      }}
    >
      <Paper
        square={desktop}
        elevation={desktop ? 0 : 8}
        sx={{
          position: 'relative',
          zIndex: 2,
          flexShrink: 0,
          overflowY: 'auto',
          p: 2,
          ...(desktop
            ? { width: PANEL_WIDTH, borderRight: `1px solid ${theme.malveon.surface.border}` }
            : {
                maxHeight: editing ? '60%' : '50%',
                mt: `-${theme.malveon.radius.sheet}px`,
                borderTopLeftRadius: theme.malveon.radius.sheet,
                borderTopRightRadius: theme.malveon.radius.sheet,
              }),
        }}
      >
        {header}
        {panel}
      </Paper>
      <Box sx={{ flexGrow: 1, minHeight: 0, minWidth: 0, position: 'relative' }}>
        <MapView>
          <MapGeofence />
          {editing && geometry.key === editKey && !geometry.drawn && geometry.center && (
            <PlaceCircleLayer
              center={geometry.center}
              radius={geometry.radius}
              onMapClick={(center) =>
                setGeometry((previous) => ({ ...previous, auto: false, center }))
              }
            />
          )}
          {!editing && <ListCamera places={places} positions={Object.values(positions)} />}
        </MapView>
        <MapCurrentLocation />
      </Box>
    </Box>
  );
};

export default GeofencesPage;
