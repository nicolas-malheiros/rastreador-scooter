import { useState } from 'react';
import { useSelector } from 'react-redux';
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
import { alpha, useTheme } from '@mui/material/styles';
import LockIcon from '@mui/icons-material/Lock';
import LockOpenIcon from '@mui/icons-material/LockOpen';
import ShareIcon from '@mui/icons-material/Share';
import DirectionsIcon from '@mui/icons-material/Directions';
import LinkIcon from '@mui/icons-material/Link';
import MapIcon from '@mui/icons-material/Map';
import NavigationIcon from '@mui/icons-material/Navigation';
import { useTranslation } from '../../common/components/LocalizationProvider';
import { useAttributePreference } from '../../common/util/preferences';
import {
  copyToClipboard,
  createServerShareLink,
  googleDirectionsLink,
  googleMapsLink,
  hasValue,
  shareOrCopy,
  wazeLink,
} from './vehicleUtils';

// Botão grande (≥ 72px) com ícone em círculo e rótulo.
const BigAction = ({ icon: Icon, label, color, onClick, disabled, busy, ...props }) => {
  const theme = useTheme();
  const { malveon } = theme;
  const tint = color || theme.palette.primary.main;
  return (
    <ButtonBase
      onClick={onClick}
      disabled={disabled}
      focusRipple
      sx={{
        minHeight: 76,
        minWidth: 0,
        px: 0.5,
        py: 1.25,
        borderRadius: `${malveon.radius.card}px`,
        display: 'flex',
        flexDirection: 'column',
        gap: 0.75,
        opacity: disabled ? 0.45 : 1,
        backgroundColor: alpha(tint, theme.palette.mode === 'dark' ? 0.16 : 0.08),
        '&:hover': { backgroundColor: alpha(tint, theme.palette.mode === 'dark' ? 0.24 : 0.14) },
        '&.Mui-focusVisible': { outline: `2px solid ${tint}`, outlineOffset: 2 },
      }}
      {...props}
    >
      <Box sx={{ height: 24, display: 'grid', placeItems: 'center', color: tint }}>
        {busy ? <CircularProgress size={20} color="inherit" /> : <Icon />}
      </Box>
      <Typography
        variant="body2"
        sx={{ fontWeight: 600, lineHeight: 1.15, textAlign: 'center', color: 'text.primary' }}
      >
        {label}
      </Typography>
    </ButtonBase>
  );
};

// Aviso discreto, mostrado no fim do sheet quando o rastreador não aceita bloqueio.
export const LockUnavailableNote = () => {
  const t = useTranslation();
  return (
    <Typography variant="caption" color="text.secondary" component="p" sx={{ textAlign: 'center' }}>
      {t('sheetLockUnavailable')}
    </Typography>
  );
};

// 3 botões grandes: Bloquear/Desbloquear, Como chegar, Compartilhar.
const VehicleActions = ({ deviceId, deviceName, position, engine, onLock, onNotify }) => {
  const t = useTranslation();
  const { malveon } = useTheme();

  const shareDisabled = useSelector((state) => state.session.server.attributes?.disableShare);
  const temporaryUser = useSelector((state) => state.session.user?.temporary);
  const navigationAppLink = useAttributePreference('navigationAppLink');
  const navigationAppTitle = useAttributePreference('navigationAppTitle');

  const [shareAnchor, setShareAnchor] = useState(null);
  const [directionsAnchor, setDirectionsAnchor] = useState(null);
  const [lockAnchor, setLockAnchor] = useState(null);
  const [sharing, setSharing] = useState(false);
  const [manualLink, setManualLink] = useState(null);

  const hasLocation =
    Boolean(position) && hasValue(position.latitude) && hasValue(position.longitude);
  const serverShareAllowed = !shareDisabled && !temporaryUser;
  const blocked = position?.attributes?.blocked;
  const showLock = !engine.hidden && (engine.loading || engine.supported);

  const share = async (live) => {
    setShareAnchor(null);
    setSharing(true);
    try {
      let url = null;
      if (live) {
        try {
          url = await createServerShareLink(deviceId);
        } catch (error) {
          // Link ao vivo indisponível: avisa e segue com a localização atual, se houver.
          if (error?.code !== 'conflict' || !hasLocation) throw error;
          onNotify(t('sheetLiveShareUnavailable'), 'info');
        }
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

  // Estado do bloqueio conhecido ⇒ um botão com a ação certa. Desconhecido ⇒ menu com as duas.
  let lockKind = null;
  if (blocked === true && engine.resume) lockKind = 'resume';
  else if (blocked === false && engine.stop) lockKind = 'stop';
  else if (engine.stop && !engine.resume) lockKind = 'stop';
  else if (engine.resume && !engine.stop) lockKind = 'resume';

  const handleLockClick = (event) => {
    if (lockKind) onLock(lockKind);
    else setLockAnchor(event.currentTarget);
  };

  const unlocking = lockKind === 'resume';

  return (
    <>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: `repeat(${showLock ? 3 : 2}, minmax(0, 1fr))`,
          gap: 1,
        }}
      >
        {showLock && (
          <BigAction
            icon={unlocking ? LockOpenIcon : LockIcon}
            label={unlocking ? t('vehicleUnlock') : t('vehicleLock')}
            color={unlocking ? undefined : malveon.danger}
            onClick={handleLockClick}
            disabled={engine.loading}
            busy={engine.loading}
            aria-haspopup={lockKind ? undefined : 'menu'}
          />
        )}
        <BigAction
          icon={DirectionsIcon}
          label={t('vehicleDirections')}
          onClick={(event) => setDirectionsAnchor(event.currentTarget)}
          disabled={!hasLocation}
          aria-haspopup="menu"
        />
        <BigAction
          icon={ShareIcon}
          label={t('vehicleShare')}
          onClick={handleShareClick}
          disabled={sharing || (!hasLocation && !serverShareAllowed)}
          busy={sharing}
        />
      </Box>

      <Menu
        anchorEl={lockAnchor}
        open={Boolean(lockAnchor)}
        onClose={() => setLockAnchor(null)}
        slotProps={{ paper: { sx: { borderRadius: `${malveon.radius.control}px` } } }}
      >
        <MenuItem
          onClick={() => {
            setLockAnchor(null);
            onLock('stop');
          }}
          sx={{ minHeight: 48 }}
        >
          <ListItemIcon>
            <LockIcon fontSize="small" sx={{ color: malveon.danger }} />
          </ListItemIcon>
          <ListItemText primary={t('vehicleLock')} />
        </MenuItem>
        <MenuItem
          onClick={() => {
            setLockAnchor(null);
            onLock('resume');
          }}
          sx={{ minHeight: 48 }}
        >
          <ListItemIcon>
            <LockOpenIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText primary={t('vehicleUnlock')} />
        </MenuItem>
      </Menu>

      <Menu
        anchorEl={shareAnchor}
        open={Boolean(shareAnchor)}
        onClose={() => setShareAnchor(null)}
        slotProps={{
          paper: {
            sx: { borderRadius: `${malveon.radius.control}px`, maxWidth: 'calc(100vw - 32px)' },
          },
        }}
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
          slotProps={{ paper: { sx: { borderRadius: `${malveon.radius.control}px` } } }}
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
        slotProps={{
          paper: {
            sx: { borderRadius: `${malveon.radius.card}px`, m: 2, width: 'calc(100% - 32px)' },
          },
        }}
      >
        <DialogTitle sx={{ fontWeight: 700 }}>{t('vehicleShare')}</DialogTitle>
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
            sx={{ minHeight: 48, flex: 1 }}
          >
            {t('sharedCancel')}
          </Button>
          <Button
            onClick={copyManualLink}
            variant="contained"
            disableElevation
            sx={{ minHeight: 48, flex: 1, fontWeight: 700 }}
          >
            {t('sharedCopy')}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default VehicleActions;
