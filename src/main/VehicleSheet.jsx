import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  ButtonBase,
  Chip,
  IconButton,
  Paper,
  Snackbar,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import CloseIcon from '@mui/icons-material/Close';
import LockIcon from '@mui/icons-material/Lock';
import PlaceIcon from '@mui/icons-material/Place';
import BatteryFullIcon from '@mui/icons-material/BatteryFull';
import BatteryAlertIcon from '@mui/icons-material/BatteryAlert';
import VpnKeyIcon from '@mui/icons-material/VpnKey';
import FenceIcon from '@mui/icons-material/Fence';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import dayjs from 'dayjs';
import { useTranslation } from '../common/components/LocalizationProvider';
import AddressValue from '../common/components/AddressValue';
import BottomSheet from '../common/components/BottomSheet';
import { useAttributePreference } from '../common/util/preferences';
import { useAdministrator } from '../common/util/permissions';
import { getVehicleStatus, isPositionLive } from '../common/util/vehicleStatus';
import { formatSpeed } from '../common/util/format';
import { mapIconKey, mapIcons } from '../map/core/preloadImages';
import { focusPosition } from '../map/main/cameraUtil';
import useDayReport from '../history/useDayReport';
import { TripItem } from '../history/TimelineItem';
import VehicleStats from './vehicle/VehicleStats';
import VehicleActions, { LockUnavailableNote } from './vehicle/VehicleActions';
import TodaySummary from './vehicle/TodaySummary';
import LockDialog from './vehicle/LockDialog';
import useEngineCommands from './vehicle/useEngineCommands';
import {
  batteryColor,
  batteryLevelOf,
  hasValue,
  historyLink,
  replayLink,
  statusPhrase,
} from './vehicle/vehicleUtils';

const RECENT_TRIPS = 3;
// Animação do sheet (300 ms) + transição do padding do mapa (250 ms).
const REFOCUS_DELAY_MS = 450;

// Nova renderização periódica para manter "parada há 12 min" correto.
const useTicker = (intervalMs) => {
  const [, forceRender] = useReducer((value) => value + 1, 0);
  useEffect(() => {
    const timer = setInterval(forceRender, intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
};

const useTodayRange = () => {
  const [range] = useState(() => ({
    from: dayjs().startOf('day').toISOString(),
    to: dayjs().endOf('day').toISOString(),
  }));
  return range;
};

// Cabeçalho (altura recolhida): avatar com anel de status, nome, frase de status e bateria.
const VehicleHeader = ({ device, position, speedUnit, onClose, panel }) => {
  const t = useTranslation();
  const { malveon } = useTheme();
  const status = getVehicleStatus(device, position);
  const color = malveon.status[status];
  const level = batteryLevelOf(position);
  const BatteryIcon = level != null && level < 20 ? BatteryAlertIcon : BatteryFullIcon;

  return (
    <Box
      sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 2, pt: panel ? 2 : 0.5, pb: 1.5 }}
    >
      <Box
        sx={{
          width: 56,
          height: 56,
          borderRadius: '50%',
          flexShrink: 0,
          display: 'grid',
          placeItems: 'center',
          border: `3px solid ${color}`,
          backgroundColor: 'background.paper',
          boxShadow: malveon.shadow.sm,
        }}
      >
        <Box
          sx={{
            width: 44,
            height: 44,
            borderRadius: '50%',
            display: 'grid',
            placeItems: 'center',
            backgroundColor: malveon.brand.ink,
          }}
        >
          <img
            src={mapIcons[mapIconKey(device.category)]}
            alt=""
            style={{ width: 26, height: 26, filter: 'brightness(0) invert(1)' }}
          />
        </Box>
      </Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        {/* Linha 1: nome e bateria. Linha 2: a frase de status tem a largura toda e pode
            quebrar em duas linhas (nunca reticências). */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
          <Typography
            component="h2"
            sx={{
              flex: 1,
              minWidth: 0,
              fontSize: malveon.typography.size.lg,
              fontWeight: 700,
              lineHeight: 1.25,
              overflowWrap: 'anywhere',
            }}
          >
            {device.name}
          </Typography>
          {level != null && (
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 0.25,
                flexShrink: 0,
                color: batteryColor(malveon, level) || 'text.secondary',
              }}
              aria-label={`${t('vehicleBattery')} ${level}%`}
            >
              <BatteryIcon sx={{ fontSize: 18, transform: 'rotate(90deg)' }} />
              <Typography variant="body2" sx={{ fontWeight: 600 }}>{`${level}%`}</Typography>
            </Box>
          )}
        </Box>
        <Box sx={{ display: 'flex', gap: 0.75, minWidth: 0, mt: 0.25 }}>
          <Box
            component="span"
            sx={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              flexShrink: 0,
              backgroundColor: color,
              alignSelf: 'flex-start',
              mt: '6px',
            }}
          />
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ fontWeight: 500, lineHeight: 1.35, overflowWrap: 'anywhere' }}
          >
            {statusPhrase(t, device, position, speedUnit)}
          </Typography>
        </Box>
      </Box>
      {onClose && (
        <IconButton
          onClick={onClose}
          aria-label={t('vehicleClose')}
          sx={{ width: 44, height: 44, flexShrink: 0, mr: -1 }}
        >
          <CloseIcon />
        </IconButton>
      )}
    </Box>
  );
};

const LinkRow = ({ icon: Icon, label, onClick }) => {
  const { malveon } = useTheme();
  return (
    <ButtonBase
      onClick={onClick}
      focusRipple
      sx={{
        width: '100%',
        minHeight: 52,
        px: 1.5,
        gap: 1.5,
        justifyContent: 'flex-start',
        borderRadius: `${malveon.radius.card}px`,
        border: `1px solid ${malveon.surface.border}`,
        '&:hover': { backgroundColor: 'action.hover' },
      }}
    >
      <Icon sx={{ color: 'primary.main' }} />
      <Typography variant="body2" sx={{ flex: 1, textAlign: 'left', fontWeight: 600 }}>
        {label}
      </Typography>
      <ChevronRightIcon sx={{ color: 'text.secondary' }} />
    </ButtonBase>
  );
};

// Conteúdo abaixo do cabeçalho: meia altura (endereço, chips, 3 botões, hoje) e altura cheia
// (últimas viagens, detalhes, Lugares, Avançado).
const VehicleBody = ({ deviceId, device, position, speedUnit }) => {
  const t = useTranslation();
  const navigate = useNavigate();
  const theme = useTheme();
  const { malveon } = theme;
  const admin = useAdministrator();
  // Quem abre um link ao vivo entra como usuário temporário: sem relatórios (o Traccar
  // responde 400), sem histórico nem Lugares.
  const temporary = useSelector((state) => Boolean(state.session.user?.temporary));

  const engine = useEngineCommands(deviceId);
  const today = useTodayRange();
  const report = useDayReport(temporary ? null : deviceId, today.from, today.to, {
    stops: false,
    refreshMs: 5 * 60 * 1000,
  });

  const [lockKind, setLockKind] = useState(null);
  const [lockOpen, setLockOpen] = useState(false);
  const [notice, setNotice] = useState(null);

  const status = getVehicleStatus(device, position);
  const live = isPositionLive(device, position);
  const moving = status === 'moving';
  const blocked = position?.attributes?.blocked === true;
  const ignition = position?.attributes?.ignition;
  const level = batteryLevelOf(position);
  const hasLocation = hasValue(position?.latitude) && hasValue(position?.longitude);
  const lockUnavailable = !engine.hidden && !engine.loading && !engine.supported;

  const notify = (message, severity = 'success') =>
    setNotice({ message, severity, key: Date.now() });

  const handleLock = (kind) => {
    setLockKind(kind);
    setLockOpen(true);
  };

  const confirmLock = async (kind) => {
    const result = await engine.send(kind);
    setLockOpen(false);
    notify(
      result === 'queued' ? t('vehicleCommandQueued') : t('vehicleCommandSent'),
      result === 'queued' ? 'info' : 'success',
    );
  };

  const recentTrips = [...report.trips]
    .sort((a, b) => new Date(b.startTime) - new Date(a.startTime))
    .slice(0, RECENT_TRIPS);

  const chipSx = { fontWeight: 600, height: 32 };

  return (
    <Box sx={{ px: 2, pb: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
      {hasLocation ? (
        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
          <PlaceIcon sx={{ fontSize: 20, color: 'primary.main', mt: '1px' }} />
          <Typography variant="body2" sx={{ wordBreak: 'break-word' }}>
            <AddressValue
              latitude={position.latitude}
              longitude={position.longitude}
              originalAddress={position.address}
              autoLoad
            />
          </Typography>
        </Box>
      ) : (
        <Typography variant="body2" color="text.secondary">
          {t('vehicleNoPosition')}
        </Typography>
      )}

      {(blocked || level != null || (live && hasValue(ignition))) && (
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          {blocked && (
            <Chip
              icon={<LockIcon sx={{ color: `${malveon.danger} !important` }} />}
              label={t('vehicleBlocked')}
              sx={{
                ...chipSx,
                color: malveon.danger,
                backgroundColor: alpha(malveon.danger, 0.12),
              }}
            />
          )}
          {level != null && (
            <Chip
              icon={<BatteryFullIcon />}
              label={`${t('vehicleBattery')} ${level}%`}
              variant="outlined"
              sx={{ ...chipSx, color: batteryColor(malveon, level) }}
            />
          )}
          {live && hasValue(ignition) && (
            <Chip
              icon={<VpnKeyIcon />}
              label={ignition ? t('sheetIgnitionOn') : t('sheetIgnitionOff')}
              variant="outlined"
              sx={chipSx}
            />
          )}
        </Box>
      )}

      <VehicleActions
        deviceId={deviceId}
        deviceName={device.name}
        position={position}
        engine={engine}
        onLock={handleLock}
        onNotify={notify}
      />

      {!temporary && <TodaySummary report={report} />}

      {/* Altura cheia */}
      {!temporary && (
        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center', mb: 0.5 }}>
            <Typography variant="body2" sx={{ fontWeight: 600, flex: 1 }}>
              {t('sheetRecentTrips')}
            </Typography>
            <Button
              size="small"
              onClick={() => navigate(historyLink(deviceId))}
              sx={{ minHeight: 44, fontWeight: 600 }}
            >
              {t('sheetSeeHistory')}
            </Button>
          </Box>
          {recentTrips.length ? (
            recentTrips.map((trip, index) => (
              <TripItem
                key={`${trip.startTime}-${trip.endTime}`}
                trip={trip}
                speedUnit={speedUnit}
                connectorTop={index > 0}
                connectorBottom={index < recentTrips.length - 1}
                onClick={() => navigate(replayLink(deviceId, trip.startTime, trip.endTime))}
              />
            ))
          ) : (
            <Typography variant="body2" color="text.secondary">
              {report.loading ? '…' : t('sheetNoTripsToday')}
            </Typography>
          )}
        </Box>
      )}

      <VehicleStats device={device} position={position} speedUnit={speedUnit} advanced={admin} />

      {!temporary && (
        <LinkRow icon={FenceIcon} label={t('sheetPlaces')} onClick={() => navigate('/geofences')} />
      )}

      {admin && (
        <Button
          variant="text"
          onClick={() => navigate(`/settings/device/${deviceId}`)}
          sx={{ alignSelf: 'flex-start', minHeight: 44, fontWeight: 600 }}
        >
          {t('sheetOpenAdmin')}
        </Button>
      )}

      {lockUnavailable && <LockUnavailableNote />}

      <LockDialog
        key={`${deviceId}-${lockKind}`}
        open={lockOpen}
        kind={lockKind}
        deviceName={device.name}
        moving={moving}
        speedText={formatSpeed(position?.speed, speedUnit)}
        onCancel={() => setLockOpen(false)}
        onConfirm={confirmLock}
      />

      <Snackbar
        key={notice?.key}
        open={Boolean(notice)}
        autoHideDuration={5000}
        onClose={() => setNotice(null)}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      >
        {notice ? (
          <Alert
            severity={notice.severity}
            variant="filled"
            onClose={() => setNotice(null)}
            sx={{ borderRadius: `${malveon.radius.control}px`, width: '100%' }}
          >
            {notice.message}
          </Alert>
        ) : null}
      </Snackbar>
    </Box>
  );
};

// Painel "Minha scooter" (contrato 3.8):
// <VehicleSheet deviceId={id} variant="sheet" | "panel" onClose={fn} onHeightChange={fn} />
// - sheet: bottom sheet de 3 alturas no celular (começa na meia altura).
// - panel: mesmo conteúdo numa coluna rolável; o MainPage a posiciona (380px à esquerda).
const VehicleSheet = ({
  deviceId,
  variant = 'sheet',
  onClose,
  onHeightChange,
  bottomOffset,
  initialSnap = 'half',
}) => {
  const t = useTranslation();
  const theme = useTheme();
  useTicker(30000);

  const device = useSelector((state) => (deviceId ? state.devices.items[deviceId] : null));
  const position = useSelector((state) => (deviceId ? state.session.positions[deviceId] : null));
  const speedUnit = useAttributePreference('speedUnit', 'kmh');
  const [snap, setSnap] = useState(initialSnap);

  // Na altura cheia o sheet cobre o marcador (aceito, como no Life360). Ao sair dela, espera o
  // padding do mapa assentar e reenquadra a scooter na área visível.
  const positionRef = useRef(position);
  positionRef.current = position;
  const refocusTimerRef = useRef(0);
  useEffect(() => () => clearTimeout(refocusTimerRef.current), []);
  const handleSnapChange = useCallback((next) => {
    setSnap((previous) => {
      if (previous === 'full' && next !== 'full') {
        clearTimeout(refocusTimerRef.current);
        refocusTimerRef.current = setTimeout(() => {
          const current = positionRef.current;
          if (current) focusPosition(current, { duration: 600 });
        }, REFOCUS_DELAY_MS);
      }
      return next;
    });
  }, []);

  const open = Boolean(device);

  useEffect(() => {
    if (!open || !onClose) return undefined;
    const handleKey = (event) => {
      if (event.key === 'Escape' && !document.querySelector('.MuiDialog-root, .MuiPopover-root')) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const header = (
    <VehicleHeader
      device={device}
      position={position}
      speedUnit={speedUnit}
      onClose={onClose}
      panel={variant === 'panel'}
    />
  );
  const body = (
    <VehicleBody
      key={deviceId}
      deviceId={deviceId}
      device={device}
      position={position}
      speedUnit={speedUnit}
    />
  );

  if (variant === 'panel') {
    return (
      <Paper
        elevation={0}
        role="region"
        aria-label={t('vehicleMyScooter')}
        sx={{
          width: '100%',
          height: '100%',
          overflowY: 'auto',
          overscrollBehavior: 'contain',
          borderRadius: `${theme.malveon.radius.card}px`,
          boxShadow: theme.malveon.shadow.lg,
          backgroundImage: 'none',
        }}
      >
        {header}
        {body}
      </Paper>
    );
  }

  return (
    <BottomSheet
      snap={snap}
      onSnapChange={handleSnapChange}
      onHeightChange={onHeightChange}
      bottomOffset={bottomOffset ?? theme.dimensions.bottomBarHeight}
      peekContent={header}
      ariaLabel={t('vehicleMyScooter')}
    >
      {body}
    </BottomSheet>
  );
};

export default VehicleSheet;
