import { useEffect, useReducer, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import {
  Alert,
  Avatar,
  Box,
  ButtonBase,
  Chip,
  Collapse,
  Fade,
  IconButton,
  Paper,
  Slide,
  Snackbar,
  Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import CloseIcon from '@mui/icons-material/Close';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import LockIcon from '@mui/icons-material/Lock';
import BatteryFullIcon from '@mui/icons-material/BatteryFull';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { useTranslation } from '../common/components/LocalizationProvider';
import { useAttributePreference } from '../common/util/preferences';
import { speedFromKnots, speedUnitString } from '../common/util/converter';
import { mapIconKey, mapIcons } from '../map/core/preloadImages';
import VehicleStats from './vehicle/VehicleStats';
import VehicleActions from './vehicle/VehicleActions';
import TodaySummary from './vehicle/TodaySummary';
import LockDialog from './vehicle/LockDialog';
import useEngineCommands from './vehicle/useEngineCommands';
import { getVehicleStatus, hasValue, isMoving, statusColors } from './vehicle/vehicleUtils';

dayjs.extend(relativeTime);

const SWIPE_THRESHOLD = 50;

const statusLabelKeys = {
  moving: 'vehicleStatusMoving',
  online: 'vehicleStatusOnline',
  offline: 'vehicleStatusOffline',
  unknown: 'vehicleStatusUnknown',
};

// Força nova renderização periódica para manter o "atualizado há X min" correto.
const useTicker = (intervalMs) => {
  const [, forceRender] = useReducer((value) => value + 1, 0);
  useEffect(() => {
    const timer = setInterval(forceRender, intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
};

const VehicleContent = ({ deviceId, desktop, onClose }) => {
  const t = useTranslation();
  useTicker(30000);

  const device = useSelector((state) => state.devices.items[deviceId]);
  const position = useSelector((state) => state.session.positions[deviceId]);
  const speedUnit = useAttributePreference('speedUnit', 'kmh');

  const engine = useEngineCommands(deviceId);

  const [expanded, setExpanded] = useState(false);
  const [lockKind, setLockKind] = useState(null);
  const [lockOpen, setLockOpen] = useState(false);
  const [notice, setNotice] = useState(null);
  const touchStartRef = useRef(null);

  if (!device) return null;

  const status = getVehicleStatus(device, position);
  const moving = isMoving(device, position);
  const lastUpdate = position?.fixTime || device.lastUpdate;
  const speedText = `${speedFromKnots(position?.speed || 0, speedUnit).toFixed(0)} ${speedUnitString(speedUnit, t)}`;
  const batteryLevel = position?.attributes?.batteryLevel;
  const blocked = position?.attributes?.blocked === true;
  const showDetails = desktop || expanded;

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

  const handleTouchStart = (event) => {
    touchStartRef.current = event.touches[0].clientY;
  };

  const handleTouchEnd = (event) => {
    if (touchStartRef.current === null) return;
    const delta = event.changedTouches[0].clientY - touchStartRef.current;
    touchStartRef.current = null;
    if (delta < -SWIPE_THRESHOLD) {
      setExpanded(true);
    } else if (delta > SWIPE_THRESHOLD) {
      if (expanded) setExpanded(false);
      else onClose();
    }
  };

  return (
    <>
      {!desktop && (
        <ButtonBase
          onClick={() => setExpanded(!expanded)}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          aria-label={expanded ? t('vehicleCollapse') : t('vehicleExpand')}
          aria-expanded={expanded}
          sx={{ width: '100%', minHeight: 28, pt: 1, display: 'flex', justifyContent: 'center' }}
        >
          <Box sx={{ width: 40, height: 5, borderRadius: 3, backgroundColor: 'divider' }} />
        </ButtonBase>
      )}

      <Box
        onTouchStart={desktop ? undefined : handleTouchStart}
        onTouchEnd={desktop ? undefined : handleTouchEnd}
        sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 2, pt: desktop ? 2 : 0.5 }}
      >
        <Avatar sx={{ width: 52, height: 52, bgcolor: statusColors[status] }}>
          <img
            src={mapIcons[mapIconKey(device.category)]}
            alt=""
            style={{ width: 30, height: 30, filter: 'brightness(0) invert(1)' }}
          />
        </Avatar>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography
            variant="caption"
            sx={{ color: 'primary.main', fontWeight: 700, letterSpacing: '0.5px' }}
          >
            {t('vehicleMyScooter').toUpperCase()}
          </Typography>
          <Typography variant="h6" noWrap sx={{ fontWeight: 800, lineHeight: 1.2 }}>
            {device.name}
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, minWidth: 0 }}>
            <Box
              component="span"
              sx={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                flexShrink: 0,
                backgroundColor: statusColors[status],
              }}
            />
            <Typography
              variant="body2"
              noWrap
              sx={{ color: statusColors[status], fontWeight: 700, flexShrink: 0 }}
            >
              {t(statusLabelKeys[status])}
            </Typography>
            <Typography
              variant="body2"
              noWrap
              color="text.secondary"
              title={
                lastUpdate
                  ? `${t('vehicleUpdated')} ${dayjs(lastUpdate).format('L LT')}`
                  : undefined
              }
            >
              {`· ${lastUpdate ? dayjs(lastUpdate).fromNow() : t('vehicleNeverUpdated')}`}
            </Typography>
          </Box>
        </Box>
        <IconButton
          onClick={onClose}
          aria-label={t('vehicleClose')}
          sx={{ width: 44, height: 44, alignSelf: 'flex-start' }}
        >
          <CloseIcon />
        </IconButton>
      </Box>

      {(blocked || hasValue(batteryLevel) || moving) && (
        <Box sx={{ display: 'flex', gap: 1, px: 2, pt: 1.5, flexWrap: 'wrap' }}>
          {moving && (
            <Chip
              size="small"
              label={speedText}
              sx={{ fontWeight: 700, bgcolor: 'rgba(59,130,246,0.15)', color: '#3b82f6' }}
            />
          )}
          {blocked && (
            <Chip
              size="small"
              icon={<LockIcon />}
              label={t('vehicleBlocked')}
              color="error"
              sx={{ fontWeight: 700 }}
            />
          )}
          {!showDetails && hasValue(batteryLevel) && (
            <Chip
              size="small"
              icon={<BatteryFullIcon />}
              label={`${Math.round(Number(batteryLevel))}%`}
              variant="outlined"
              sx={{ fontWeight: 700 }}
            />
          )}
        </Box>
      )}

      <Box sx={{ px: 2, pt: 2 }}>
        <VehicleActions
          deviceId={deviceId}
          deviceName={device.name}
          position={position}
          engine={engine}
          onLock={handleLock}
          onNotify={notify}
        />
      </Box>

      <Collapse in={showDetails} timeout="auto">
        <Box sx={{ px: 2, pt: 2 }}>
          <VehicleStats position={position} speedText={speedText} />
          <TodaySummary deviceId={deviceId} />
        </Box>
      </Collapse>

      {!desktop && (
        <ButtonBase
          onClick={() => setExpanded(!expanded)}
          sx={{
            width: '100%',
            minHeight: 44,
            mt: 1,
            gap: 0.5,
            color: 'text.secondary',
            typography: 'body2',
            fontWeight: 600,
          }}
        >
          {expanded ? t('vehicleCollapse') : t('vehicleExpand')}
          {expanded ? <ExpandMoreIcon fontSize="small" /> : <ExpandLessIcon fontSize="small" />}
        </ButtonBase>
      )}
      <Box sx={{ height: desktop ? 16 : 4 }} />

      <LockDialog
        key={`${deviceId}-${lockKind}`}
        open={lockOpen}
        kind={lockKind}
        deviceName={device.name}
        moving={moving}
        speedText={speedText}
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
            sx={{ borderRadius: '16px', width: '100%' }}
          >
            {notice.message}
          </Alert>
        ) : null}
      </Snackbar>
    </>
  );
};

// Painel "Minha scooter": folha que sobe sobre a lista no celular e card flutuante no desktop.
const VehicleSheet = ({ deviceId, onClose }) => {
  const t = useTranslation();
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up('md'));

  // Mantém o último dispositivo durante a animação de saída.
  const [shownId, setShownId] = useState(deviceId);
  useEffect(() => {
    if (deviceId) setShownId(deviceId);
  }, [deviceId]);

  const open = Boolean(deviceId);

  useEffect(() => {
    if (!open) return undefined;
    const handleKey = (event) => {
      if (event.key === 'Escape' && !document.querySelector('.MuiDialog-root')) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const paperSx = desktop
    ? {
        position: 'fixed',
        zIndex: 1050,
        bottom: theme.spacing(3),
        left: `calc(${theme.dimensions.drawerWidthDesktop} + ${theme.spacing(4.5)})`,
        width: 380,
        maxHeight: `calc(100vh - ${theme.spacing(6)})`,
        overflowY: 'auto',
        borderRadius: '24px',
        boxShadow: '0px 8px 32px rgba(0,0,0,0.35)',
        backgroundImage: 'none',
      }
    : {
        position: 'fixed',
        zIndex: 1050,
        left: 0,
        right: 0,
        bottom: theme.dimensions.bottomBarHeight,
        maxHeight: `calc(100dvh - ${theme.dimensions.bottomBarHeight}px - 72px)`,
        overflowY: 'auto',
        overscrollBehavior: 'contain',
        borderTopLeftRadius: '24px',
        borderTopRightRadius: '24px',
        borderBottomLeftRadius: 0,
        borderBottomRightRadius: 0,
        boxShadow: '0px -8px 32px rgba(0,0,0,0.35)',
        backgroundImage: 'none',
      };

  const Transition = desktop ? Fade : Slide;
  const transitionProps = desktop ? {} : { direction: 'up' };

  return (
    <Transition
      in={open}
      mountOnEnter
      unmountOnExit
      onExited={() => setShownId(null)}
      {...transitionProps}
    >
      <Paper elevation={0} sx={paperSx} role="region" aria-label={t('vehicleMyScooter')}>
        {shownId && (
          <VehicleContent key={shownId} deviceId={shownId} desktop={desktop} onClose={onClose} />
        )}
      </Paper>
    </Transition>
  );
};

export default VehicleSheet;
