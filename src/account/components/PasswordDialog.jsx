import { useState } from 'react';
import { useSelector } from 'react-redux';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  useMediaQuery,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useTranslation } from '../../common/components/LocalizationProvider';
import PasswordField from '../../common/components/PasswordField';
import { useCatch } from '../../reactHelper';
import saveUser from '../saveUser';

const MIN_LENGTH = 6;

const PasswordDialog = ({ open, onClose, onSaved }) => {
  const t = useTranslation();
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const userId = useSelector((state) => state.session.user.id);

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);

  const tooShort = password.length > 0 && password.length < MIN_LENGTH;
  const mismatch = confirm.length > 0 && confirm !== password;
  const valid = password.length >= MIN_LENGTH && confirm === password;

  const reset = () => {
    setPassword('');
    setConfirm('');
  };

  const handleSave = useCatch(async () => {
    setSaving(true);
    try {
      await saveUser(userId, (current) => ({ ...current, password }));
      reset();
      onSaved?.();
      onClose();
    } finally {
      setSaving(false);
    }
  });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullScreen={fullScreen}
      fullWidth
      maxWidth="xs"
      slotProps={{ transition: { onExited: reset } }}
    >
      <DialogTitle>{t('accountChangePassword')}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <PasswordField
            label={t('accountNewPassword')}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            size="medium"
            error={tooShort}
            helperText={tooShort ? t('accountPasswordTooShort') : ' '}
          />
          <PasswordField
            label={t('accountConfirmPassword')}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
            size="medium"
            error={mismatch}
            helperText={mismatch ? t('accountPasswordMismatch') : ' '}
          />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>{t('sharedCancel')}</Button>
        <Button
          variant="contained"
          disableElevation
          onClick={handleSave}
          disabled={!valid || saving}
        >
          {t('sharedSave')}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default PasswordDialog;
