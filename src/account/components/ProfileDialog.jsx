import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  useMediaQuery,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useTranslation } from '../../common/components/LocalizationProvider';
import { sessionActions } from '../../store';
import { useCatch } from '../../reactHelper';
import saveUser from '../saveUser';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Perfil: só nome, e-mail e telefone (o resto do formulário Traccar fica no Modo administrador).
const ProfileDialog = ({ open, onClose, onSaved }) => {
  const t = useTranslation();
  const dispatch = useDispatch();
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const user = useSelector((state) => state.session.user);

  const [form, setForm] = useState({ name: '', email: '', phone: '' });
  const [saving, setSaving] = useState(false);

  const emailValid = EMAIL_PATTERN.test(form.email.trim());
  const valid = form.name.trim() && emailValid;

  const handleSave = useCatch(async () => {
    setSaving(true);
    try {
      const result = await saveUser(user.id, (current) => ({
        ...current,
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || null,
      }));
      dispatch(sessionActions.updateUser(result));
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
      slotProps={{
        transition: {
          onEnter: () =>
            setForm({ name: user.name || '', email: user.email || '', phone: user.phone || '' }),
        },
      }}
    >
      <DialogTitle>{t('accountProfile')}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField
            label={t('sharedName')}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            autoComplete="name"
            size="medium"
            required
          />
          <TextField
            label={t('accountEmail')}
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            type="email"
            autoComplete="email"
            size="medium"
            required
            error={Boolean(form.email) && !emailValid}
            helperText={form.email && !emailValid ? t('accountEmailInvalid') : ' '}
          />
          <TextField
            label={t('sharedPhone')}
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            type="tel"
            autoComplete="tel"
            size="medium"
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

export default ProfileDialog;
