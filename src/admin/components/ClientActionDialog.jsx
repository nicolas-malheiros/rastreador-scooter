import { useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from '@mui/material';
import { useCatch } from '../../reactHelper';
import { updateUser } from '../clientsApi';
import {
  applyRenewal,
  formatBRL,
  formatDate,
  getPlanPrice,
  getRenewedExpiration,
} from '../subscription';
import useAdminTranslation from './useAdminTranslation';

export const ACTION_RENEW = 'renew';
export const ACTION_SUSPEND = 'suspend';
export const ACTION_REACTIVATE = 'reactivate';

// Confirmação + execução de Renovar / Suspender / Reativar.
const ClientActionDialog = ({ action, client, onClose, onDone }) => {
  const t = useAdminTranslation();
  const [busy, setBusy] = useState(false);

  const handleConfirm = useCatch(async () => {
    setBusy(true);
    try {
      const result = await updateUser(client.id, (current) => {
        switch (action) {
          case ACTION_RENEW:
            return applyRenewal(current);
          case ACTION_SUSPEND:
            return { ...current, disabled: true };
          default:
            return { ...current, disabled: false };
        }
      });
      onDone(result, action);
    } finally {
      setBusy(false);
    }
  });

  if (!client || !action) {
    return null;
  }

  let title;
  let text;
  let confirmLabel;
  let color = 'primary';
  if (action === ACTION_RENEW) {
    title = t('subscriptionRenew');
    text = t('subscriptionRenewConfirm', {
      name: client.name,
      date: formatDate(getRenewedExpiration(client)),
      price: formatBRL(getPlanPrice(client)),
    });
    confirmLabel = t('subscriptionRenew');
  } else if (action === ACTION_SUSPEND) {
    title = t('subscriptionSuspend');
    text = t('subscriptionSuspendConfirm', { name: client.name });
    confirmLabel = t('subscriptionSuspend');
    color = 'error';
  } else {
    title = t('subscriptionReactivate');
    text = t('subscriptionReactivateConfirm', { name: client.name });
    confirmLabel = t('subscriptionReactivate');
  }

  return (
    <Dialog open onClose={busy ? undefined : onClose} fullWidth maxWidth="xs">
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <DialogContentText>{text}</DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>
          {t('sharedCancel')}
        </Button>
        <Button variant="contained" color={color} onClick={handleConfirm} disabled={busy}>
          {confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ClientActionDialog;
