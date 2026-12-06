import { useState } from 'react';
import { useSelector } from 'react-redux';
import dayjs from 'dayjs';
import { Alert, Box, Button, IconButton } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import {
  formatDate,
  getDaysLeft,
  getStatus,
  STATUS_EXPIRED,
  STATUS_EXPIRING,
  supportWhatsappLink,
} from './subscription';
import useAdminTranslation from './components/useAdminTranslation';

const STORAGE_KEY = 'subscriptionBannerDismissed';

const readDismissed = () => {
  try {
    return window.sessionStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
};

const writeDismissed = (value) => {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, value);
  } catch {
    // sessionStorage indisponível (modo privado): o aviso apenas volta a aparecer.
  }
};

// Aviso discreto na tela principal quando a assinatura do usuário logado
// vence em breve ou já venceu. Fechar esconde até o dia seguinte (por sessão).
// Layout neutro: ocupa 100% da largura do container. Quem usa decide onde fica (`sx` opcional).
const SubscriptionBanner = ({ sx }) => {
  const t = useAdminTranslation();
  const user = useSelector((state) => state.session.user);
  const today = dayjs().format('YYYY-MM-DD');
  const [dismissed, setDismissed] = useState(() => readDismissed() === today);

  if (!user || user.administrator || dismissed) {
    return null;
  }
  const status = getStatus(user);
  if (status !== STATUS_EXPIRING && status !== STATUS_EXPIRED) {
    return null;
  }

  const days = getDaysLeft(user);
  const date = formatDate(user.expirationTime);
  let text;
  if (status === STATUS_EXPIRED) {
    text = t('subscriptionBannerExpired', { date });
  } else if (dayjs(user.expirationTime).isSame(dayjs(), 'day')) {
    text = t('subscriptionBannerExpiresToday');
  } else {
    text =
      days === 1
        ? t('admBannerExpiresTomorrow', { date })
        : t('subscriptionBannerExpiring', { days, date });
  }

  const handleClose = () => {
    writeDismissed(today);
    setDismissed(true);
  };

  return (
    <Box sx={{ width: '100%', minWidth: 0, ...sx }}>
      <Alert
        severity={status === STATUS_EXPIRED ? 'error' : 'warning'}
        variant="filled"
        sx={{
          borderRadius: (theme) => `${theme.malveon.radius.card}px`,
          boxShadow: (theme) => theme.malveon.shadow.lg,
          alignItems: 'center',
          flexWrap: { xs: 'wrap', sm: 'nowrap' },
          '& .MuiAlert-message': { flex: '1 1 160px', minWidth: 0 },
          '& .MuiAlert-action': { pt: 0, ml: 'auto', alignItems: 'center' },
        }}
        action={
          <>
            <Button
              size="small"
              color="inherit"
              variant="outlined"
              startIcon={<WhatsAppIcon />}
              href={supportWhatsappLink(t('subscriptionSupportMessage', { name: user.name, date }))}
              target="_blank"
              rel="noopener noreferrer"
              sx={{ whiteSpace: 'nowrap' }}
            >
              {t('subscriptionBannerAction')}
            </Button>
            <IconButton size="small" color="inherit" onClick={handleClose} sx={{ ml: 0.5 }}>
              <CloseIcon fontSize="small" />
            </IconButton>
          </>
        }
      >
        {text}
      </Alert>
    </Box>
  );
};

export default SubscriptionBanner;
