import { useState } from 'react';
import { useSelector } from 'react-redux';
import {
  Box,
  ButtonBase,
  CircularProgress,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import LockIcon from '@mui/icons-material/Lock';
import LockOpenIcon from '@mui/icons-material/LockOpen';
import ShareIcon from '@mui/icons-material/Share';
import DirectionsIcon from '@mui/icons-material/Directions';
import MapIcon from '@mui/icons-material/Map';
import NavigationIcon from '@mui/icons-material/Navigation';
import { useTranslation } from '../../common/components/LocalizationProvider';
import { useAttributePreference } from '../../common/util/preferences';
import { googleDirectionsLink, hasValue, wazeLink } from './vehicleUtils';
import ShareDialog from './ShareDialog';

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

// Botões grandes: Bloquear/Desbloquear, Como chegar, Compartilhar.
const VehicleActions = ({ deviceId, deviceName, position, engine, onLock, onNotify }) => {
  const t = useTranslation();
  const { malveon } = useTheme();

  const shareDisabled = useSelector((state) => state.session.server.attributes?.disableShare);
  const temporaryUser = useSelector((state) => state.session.user?.temporary);
  const navigationAppLink = useAttributePreference('navigationAppLink');
  const navigationAppTitle = useAttributePreference('navigationAppTitle');

  const [directionsAnchor, setDirectionsAnchor] = useState(null);
  const [lockAnchor, setLockAnchor] = useState(null);
  const [shareOpen, setShareOpen] = useState(false);

  const hasLocation =
    Boolean(position) && hasValue(position.latitude) && hasValue(position.longitude);
  const serverShareAllowed = !shareDisabled && !temporaryUser;
  const blocked = position?.attributes?.blocked;
  const showLock = !engine.hidden && (engine.loading || engine.supported);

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
          onClick={() => setShareOpen(true)}
          disabled={!hasLocation && !serverShareAllowed}
          aria-haspopup="dialog"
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

      <ShareDialog
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        deviceId={deviceId}
        deviceName={deviceName}
        position={hasLocation ? position : null}
        liveAllowed={serverShareAllowed}
        onNotify={onNotify}
      />
    </>
  );
};

export default VehicleActions;
