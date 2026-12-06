import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import LockIcon from '@mui/icons-material/Lock';
import LockOpenIcon from '@mui/icons-material/LockOpen';
import { useTranslation } from '../../common/components/LocalizationProvider';

// Diálogo de confirmação obrigatório para bloquear/desbloquear. Quando a scooter está em
// movimento, o bloqueio exige marcar explicitamente que o usuário entende o risco.
const LockDialog = ({ open, kind, deviceName, moving, speedText, onCancel, onConfirm }) => {
  const t = useTranslation();
  const theme = useTheme();
  const { malveon } = theme;
  const [accepted, setAccepted] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);

  const locking = kind === 'stop';
  const needsRiskAck = locking && moving;

  const handleClose = () => {
    if (sending) return;
    setAccepted(false);
    setError(null);
    onCancel();
  };

  const handleConfirm = async () => {
    setSending(true);
    setError(null);
    try {
      await onConfirm(kind);
      setAccepted(false);
    } catch (e) {
      // O Traccar pode devolver um stack trace inteiro; mostramos só a primeira linha.
      const detail = e?.message && e.message !== 'unsupported' ? e.message.split('\n')[0] : '';
      const shortDetail = detail.length > 160 ? `${detail.slice(0, 160)}…` : detail;
      setError(
        shortDetail ? `${t('vehicleCommandError')}: ${shortDetail}` : t('vehicleCommandError'),
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      fullWidth
      maxWidth="xs"
      slotProps={{
        paper: {
          sx: { borderRadius: `${malveon.radius.card}px`, m: 2, width: 'calc(100% - 32px)' },
        },
      }}
    >
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1.5, fontWeight: 700 }}>
        <Box
          sx={{
            width: 44,
            height: 44,
            borderRadius: '50%',
            display: 'grid',
            placeItems: 'center',
            flexShrink: 0,
            backgroundColor: alpha(locking ? malveon.danger : malveon.brand.main, 0.15),
            color: locking ? malveon.danger : malveon.brand.main,
          }}
        >
          {locking ? <LockIcon /> : <LockOpenIcon />}
        </Box>
        {locking ? t('vehicleLockTitle') : t('vehicleUnlockTitle')}
      </DialogTitle>
      <DialogContent>
        {deviceName && (
          <Typography variant="subtitle2" sx={{ mb: 1 }}>
            {deviceName}
          </Typography>
        )}
        <Typography variant="body2" color="text.secondary">
          {locking ? t('vehicleLockMessage') : t('vehicleUnlockMessage')}
        </Typography>
        {needsRiskAck && (
          <Alert
            severity="error"
            variant="filled"
            sx={{ mt: 2, borderRadius: `${malveon.radius.control}px` }}
          >
            {`${t('vehicleLockMovingWarning')} (${speedText})`}
          </Alert>
        )}
        {needsRiskAck && (
          <FormControlLabel
            sx={{ mt: 1, minHeight: 44 }}
            control={
              <Checkbox
                color="error"
                checked={accepted}
                onChange={(e) => setAccepted(e.target.checked)}
                disabled={sending}
              />
            }
            label={<Typography variant="body2">{t('vehicleLockMovingConfirm')}</Typography>}
          />
        )}
        {error && (
          <Alert
            severity="error"
            sx={{ mt: 2, borderRadius: `${malveon.radius.control}px`, wordBreak: 'break-word' }}
          >
            {error}
          </Alert>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 3, gap: 1 }}>
        <Button
          onClick={handleClose}
          disabled={sending}
          sx={{ minHeight: 48, flex: 1 }}
          variant="outlined"
          color="inherit"
        >
          {t('sharedCancel')}
        </Button>
        <Button
          onClick={handleConfirm}
          disabled={sending || (needsRiskAck && !accepted)}
          variant="contained"
          color={locking ? 'error' : 'primary'}
          sx={{ minHeight: 48, flex: 1, fontWeight: 700 }}
          startIcon={sending ? <CircularProgress size={18} color="inherit" /> : null}
        >
          {sending && t('vehicleSending')}
          {!sending && (locking ? t('vehicleLock') : t('vehicleUnlock'))}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default LockDialog;
