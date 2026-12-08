import { useEffect, useState } from 'react';
import dayjs from 'dayjs';
import {
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import CloseIcon from '@mui/icons-material/Close';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import IosShareIcon from '@mui/icons-material/IosShare';
import LinkIcon from '@mui/icons-material/Link';
import { useTranslation } from '../../common/components/LocalizationProvider';
import {
  copyToClipboard,
  createServerShareLink,
  fetchServerShareLink,
  googleMapsLink,
  revokeServerShareLink,
  whatsappLink,
} from './vehicleUtils';

const WHATSAPP_GREEN = '#25D366';
const DURATIONS = [1, 24, 168];

const formatExpiration = (expiration) => {
  if (!expiration) return null;
  const date = dayjs(expiration);
  return date.isSame(dayjs(), 'day') ? date.format('HH:mm') : date.format('DD/MM [·] HH:mm');
};

// Compartilhar localização: link ao vivo (principal) por link, WhatsApp ou menu do celular;
// e, como alternativa, só a localização atual (Google Maps).
const ShareDialog = ({ open, onClose, deviceId, deviceName, position, liveAllowed, onNotify }) => {
  const t = useTranslation();
  const { malveon } = useTheme();

  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState(null);
  const [hours, setHours] = useState(24);

  const hasLocation = position?.latitude != null && position?.longitude != null;
  const currentUrl = hasLocation ? googleMapsLink(position.latitude, position.longitude) : null;
  const canNativeShare = typeof navigator !== 'undefined' && Boolean(navigator.share);

  // Ao abrir, busca o link ao vivo que já existe (assim dá para reenviar o mesmo link).
  useEffect(() => {
    if (!open || !liveAllowed) return undefined;
    let cancelled = false;
    setLoading(true);
    fetchServerShareLink(deviceId)
      .catch(() => null)
      .then((existing) => {
        if (!cancelled) setLink(existing);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, liveAllowed, deviceId]);

  const message = (url, live) =>
    `${t(live ? 'shareLiveMessage' : 'shareCurrentMessage')} ${deviceName}: ${url}`;

  const copy = async (url) => {
    const copied = await copyToClipboard(url);
    onNotify(t(copied ? 'vehicleLinkCopied' : 'vehicleShareError'), copied ? 'success' : 'error');
  };

  const sendWhatsApp = (url, live) => {
    window.open(whatsappLink(message(url, live)), '_blank', 'noopener,noreferrer');
  };

  const nativeShare = async (url, live) => {
    try {
      await navigator.share({ title: deviceName, text: message(url, live).replace(url, ''), url });
    } catch (error) {
      if (error?.name !== 'AbortError') copy(url);
    }
  };

  const createLink = async () => {
    setBusy(true);
    try {
      const created = await createServerShareLink(deviceId, hours);
      if (!created) throw new Error('no-url');
      setLink(created);
    } catch {
      onNotify(t('vehicleShareError'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const stopSharing = async () => {
    setBusy(true);
    try {
      await revokeServerShareLink(deviceId);
      setLink(null);
      onNotify(t('shareStopped'), 'success');
    } catch {
      onNotify(t('vehicleShareError'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const actionButtons = (url, live) => (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: `repeat(${canNativeShare ? 3 : 2}, minmax(0, 1fr))`,
        gap: 1,
      }}
    >
      <Button
        variant={live ? 'contained' : 'outlined'}
        disableElevation
        startIcon={<ContentCopyIcon />}
        onClick={() => copy(url)}
        sx={{ minHeight: 48, fontWeight: 700 }}
      >
        {t('sharedCopy')}
      </Button>
      <Button
        variant="contained"
        disableElevation
        startIcon={<WhatsAppIcon />}
        onClick={() => sendWhatsApp(url, live)}
        sx={{
          minHeight: 48,
          fontWeight: 700,
          color: '#fff',
          backgroundColor: WHATSAPP_GREEN,
          '&:hover': { backgroundColor: '#1ebe5b' },
        }}
      >
        WhatsApp
      </Button>
      {canNativeShare && (
        <Button
          variant="outlined"
          color="inherit"
          startIcon={<IosShareIcon />}
          onClick={() => nativeShare(url, live)}
          sx={{ minHeight: 48, fontWeight: 600 }}
        >
          {t('shareMore')}
        </Button>
      )}
    </Box>
  );

  const renderLive = () => {
    if (loading) {
      return (
        <Box sx={{ display: 'grid', placeItems: 'center', py: 3 }}>
          <CircularProgress size={28} />
        </Box>
      );
    }
    if (link) {
      const until = formatExpiration(link.expiration);
      return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <TextField
            fullWidth
            size="small"
            value={link.url}
            onFocus={(event) => event.target.select()}
            slotProps={{ input: { readOnly: true, startAdornment: <LinkIcon sx={{ mr: 1 }} /> } }}
            aria-label={t('sharedLink')}
          />
          {actionButtons(link.url, true)}
          <Box
            sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}
          >
            <Typography variant="body2" color="text.secondary">
              {until ? `${t('shareValidUntil')} ${until}` : t('shareActive')}
            </Typography>
            <Button
              size="small"
              color="error"
              onClick={stopSharing}
              disabled={busy}
              sx={{ minHeight: 40, flexShrink: 0 }}
            >
              {t('shareStop')}
            </Button>
          </Box>
        </Box>
      );
    }
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <Typography variant="body2" color="text.secondary">
          {t('vehicleShareLiveHint')}
        </Typography>
        <Box>
          <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.75 }}>
            {t('shareDuration')}
          </Typography>
          <ToggleButtonGroup
            exclusive
            fullWidth
            size="small"
            value={hours}
            onChange={(_, value) => value && setHours(value)}
          >
            {DURATIONS.map((value) => (
              <ToggleButton key={value} value={value} sx={{ minHeight: 44 }}>
                {t(`shareDuration${value}`)}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
        </Box>
        <Button
          variant="contained"
          disableElevation
          size="large"
          startIcon={busy ? <CircularProgress size={18} color="inherit" /> : <LinkIcon />}
          onClick={createLink}
          disabled={busy}
          sx={{ minHeight: 52, fontWeight: 700 }}
        >
          {t('shareCreateLink')}
        </Button>
      </Box>
    );
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="xs"
      slotProps={{
        paper: {
          sx: { borderRadius: `${malveon.radius.card}px`, m: 2, width: 'calc(100% - 32px)' },
        },
      }}
    >
      <DialogTitle sx={{ fontWeight: 700, pr: 6 }}>
        {t('shareTitle')}
        <IconButton
          aria-label={t('sharedHide')}
          onClick={onClose}
          sx={{ position: 'absolute', right: 8, top: 8 }}
        >
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pb: 3 }}>
        {liveAllowed && (
          <Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>
              {t('shareLiveTitle')}
            </Typography>
            {renderLive()}
          </Box>
        )}
        {liveAllowed && currentUrl && <Divider />}
        {currentUrl && (
          <Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
              {t('shareCurrentTitle')}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              {t('shareCurrentHint')}
            </Typography>
            {actionButtons(currentUrl, false)}
          </Box>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default ShareDialog;
