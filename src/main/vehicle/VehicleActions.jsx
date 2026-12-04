import { useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Button,
  ButtonBase,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material';
import LockIcon from '@mui/icons-material/Lock';
import LockOpenIcon from '@mui/icons-material/LockOpen';
import ShareIcon from '@mui/icons-material/Share';
import DirectionsIcon from '@mui/icons-material/Directions';
import HistoryIcon from '@mui/icons-material/History';
import FenceIcon from '@mui/icons-material/Fence';
import LinkIcon from '@mui/icons-material/Link';
import MapIcon from '@mui/icons-material/Map';
import NavigationIcon from '@mui/icons-material/Navigation';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import { useTranslation } from '../../common/components/LocalizationProvider';
import { useAttributePreference } from '../../common/util/preferences';
import {
  copyToClipboard,
  createServerShareLink,
  googleDirectionsLink,
  googleMapsLink,
  hasValue,
  shareOrCopy,
  startOfToday,
  wazeLink,
} from './vehicleUtils';

const QuickAction = ({ icon: Icon, label, onClick, disabled, busy }) => (
  <ButtonBase
    onClick={onClick}
    disabled={disabled}
    focusRipple
    aria-label={label}
    sx={{
      borderRadius: '16px',
      minHeight: 76,
      minWidth: 0,
      px: 0.5,
      py: 1,
      display: 'flex',
      flexDirection: 'column',
      gap: 0.75,
      opacity: disabled ? 0.4 : 1,
      '&:hover': { backgroundColor: 'action.hover' },
    }}
  >
    <Box
      sx={{
        width: 44,
        height: 44,
        borderRadius: '50%',
        display: 'grid',
        placeItems: 'center',
        backgroundColor: 'rgba(16,185,129,0.15)',
        color: 'primary.main',
      }}
    >
      {busy ? <CircularProgress size={20} /> : <Icon />}
    </Box>
    <Typography
      variant="caption"
      sx={{ fontWeight: 600, lineHeight: 1.15, textAlign: 'center', color: 'text.primary' }}
    >
      {label}
    </Typography>
  </ButtonBase>
);

const VehicleActions = ({ deviceId, deviceName, position, engine, onLock, onNotify }) => {
  const t = useTranslation();
  const navigate = useNavigate();

  const shareDisabled = useSelector((state) => state.session.server.attributes?.disableShare);
  const temporaryUser = useSelector((state) => state.session.user?.temporary);
  const navigationAppLink = useAttributePreference('navigationAppLink');
  const navigationAppTitle = useAttributePreference('navigationAppTitle');

  const [shareAnchor, setShareAnchor] = useState(null);
  const [directionsAnchor, setDirectionsAnchor] = useState(null);
  const [sharing, setSharing] = useState(false);
  const [manualLink, setManualLink] = useState(null);

  const hasLocation =
    Boolean(position) && hasValue(position.latitude) && hasValue(position.longitude);
  const serverShareAllowed = !shareDisabled && !temporaryUser;
  const blocked = position?.attributes?.blocked;

  const share = async (live) => {
    setShareAnchor(null);
    setSharing(true);
    try {
      let url = null;
      if (live) {
        url = await createServerShareLink(deviceId);
      }
      if (!url && hasLocation) {
        url = googleMapsLink(position.latitude, position.longitude);
      }
      if (!url) throw new Error('no-url');
      const result = await shareOrCopy({
        title: deviceName,
        text: `${t('vehicleShareText')} ${deviceName}:`,
        url,
      });
      if (result === 'copied') onNotify(t('vehicleLinkCopied'), 'success');
      // Sem permissão para compartilhar/copiar automaticamente: mostra o link para copiar.
      if (result === 'failed') setManualLink(url);
    } catch {
      onNotify(t('vehicleShareError'), 'error');
    } finally {
      setSharing(false);
    }
  };

  const handleShareClick = (event) => {
    if (serverShareAllowed) {
      setShareAnchor(event.currentTarget);
    } else {
      share(false);
    }
  };

  const copyManualLink = async () => {
    const copied = await copyToClipboard(manualLink);
    onNotify(t(copied ? 'vehicleLinkCopied' : 'vehicleShareError'), copied ? 'success' : 'error');
    if (copied) setManualLink(null);
  };

  const openExternal = (url) => {
    setDirectionsAnchor(null);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const historyToday = () => {
    const query = new URLSearchParams({
      deviceId,
      from: startOfToday(),
      to: new Date().toISOString(),
    });
    navigate(`/replay?${query.toString()}`);
  };

  const renderEngineButtons = () => {
    if (engine.hidden) return null;
    if (!engine.loading && !engine.supported) {
      return (
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            p: 1.5,
            mb: 1,
            borderRadius: '16px',
            color: 'text.secondary',
            backgroundColor: 'action.hover',
          }}
        >
          <InfoOutlinedIcon fontSize="small" />
          <Typography variant="body2">{t('vehicleLockUnavailable')}</Typography>
        </Box>
      );
    }
    const loadingIcon = engine.loading ? <CircularProgress size={18} color="inherit" /> : null;
    return (
      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1, mb: 1 }}>
        <Button
          variant={blocked === true ? 'outlined' : 'contained'}
          color="error"
          size="large"
          disabled={engine.loading || !engine.stop}
          onClick={() => onLock('stop')}
          startIcon={loadingIcon || <LockIcon />}
          sx={{ minHeight: 56, borderRadius: '16px', fontWeight: 800, fontSize: '1rem' }}
        >
          {t('vehicleLock')}
        </Button>
        <Button
          variant={blocked === true ? 'contained' : 'outlined'}
          color="primary"
          size="large"
          disabled={engine.loading || !engine.resume}
          onClick={() => onLock('resume')}
          startIcon={loadingIcon || <LockOpenIcon />}
          sx={{ minHeight: 56, borderRadius: '16px', fontWeight: 800, fontSize: '1rem' }}
        >
          {t('vehicleUnlock')}
        </Button>
      </Box>
    );
  };

  return (
    <>
      {renderEngineButtons()}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 0.5 }}>
        <QuickAction
          icon={ShareIcon}
          label={t('vehicleShare')}
          onClick={handleShareClick}
          disabled={sharing || (!hasLocation && !serverShareAllowed)}
          busy={sharing}
        />
        <QuickAction
          icon={DirectionsIcon}
          label={t('vehicleDirections')}
          onClick={(event) => setDirectionsAnchor(event.currentTarget)}
          disabled={!hasLocation}
        />
        <QuickAction icon={HistoryIcon} label={t('vehicleHistoryToday')} onClick={historyToday} />
        <QuickAction
          icon={FenceIcon}
          label={t('vehicleGeofences')}
          onClick={() => navigate('/geofences')}
        />
      </Box>

      <Menu
        anchorEl={shareAnchor}
        open={Boolean(shareAnchor)}
        onClose={() => setShareAnchor(null)}
        slotProps={{ paper: { sx: { borderRadius: '16px', maxWidth: 'calc(100vw - 32px)' } } }}
      >
        <MenuItem onClick={() => share(true)} sx={{ minHeight: 48, whiteSpace: 'normal' }}>
          <ListItemIcon>
            <LinkIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText primary={t('vehicleShareLive')} secondary={t('vehicleShareLiveHint')} />
        </MenuItem>
        {hasLocation && (
          <MenuItem onClick={() => share(false)} sx={{ minHeight: 48 }}>
            <ListItemIcon>
              <MapIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText primary={t('vehicleShareCurrent')} />
          </MenuItem>
        )}
      </Menu>

      {hasLocation && (
        <Menu
          anchorEl={directionsAnchor}
          open={Boolean(directionsAnchor)}
          onClose={() => setDirectionsAnchor(null)}
          slotProps={{ paper: { sx: { borderRadius: '16px' } } }}
        >
          <MenuItem
            onClick={() =>
              openExternal(googleDirectionsLink(position.latitude, position.longitude))
            }
            sx={{ minHeight: 48 }}
          >
            <ListItemIcon>
              <MapIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText primary="Google Maps" />
          </MenuItem>
          <MenuItem
            onClick={() => openExternal(wazeLink(position.latitude, position.longitude))}
            sx={{ minHeight: 48 }}
          >
            <ListItemIcon>
              <NavigationIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText primary="Waze" />
          </MenuItem>
          {navigationAppTitle && navigationAppLink && (
            <MenuItem
              onClick={() =>
                openExternal(
                  navigationAppLink
                    .replace('{latitude}', position.latitude)
                    .replace('{longitude}', position.longitude),
                )
              }
              sx={{ minHeight: 48 }}
            >
              <ListItemIcon>
                <DirectionsIcon fontSize="small" />
              </ListItemIcon>
              <ListItemText primary={navigationAppTitle} />
            </MenuItem>
          )}
        </Menu>
      )}

      <Dialog
        open={Boolean(manualLink)}
        onClose={() => setManualLink(null)}
        fullWidth
        maxWidth="xs"
        slotProps={{ paper: { sx: { borderRadius: '24px', m: 2, width: 'calc(100% - 32px)' } } }}
      >
        <DialogTitle sx={{ fontWeight: 800 }}>{t('vehicleShare')}</DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            value={manualLink || ''}
            label={t('sharedLink')}
            onFocus={(event) => event.target.select()}
            slotProps={{ input: { readOnly: true } }}
            sx={{ mt: 1 }}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3, gap: 1 }}>
          <Button
            onClick={() => setManualLink(null)}
            variant="outlined"
            color="inherit"
            sx={{ minHeight: 48, borderRadius: '16px', flex: 1 }}
          >
            {t('sharedCancel')}
          </Button>
          <Button
            onClick={copyManualLink}
            variant="contained"
            sx={{ minHeight: 48, borderRadius: '16px', flex: 1, fontWeight: 700 }}
          >
            {t('sharedCopy')}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default VehicleActions;
