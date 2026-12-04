import { useState, useSyncExternalStore } from 'react';
import {
  Box,
  Button,
  IconButton,
  Paper,
  Slide,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import IosShareIcon from '@mui/icons-material/IosShare';
import AddToHomeScreenIcon from '@mui/icons-material/AddToHomeScreen';
import { useTranslation } from './LocalizationProvider';

const STORAGE_KEY = 'pwaInstallPromptDismissed';
const SNOOZE_MS = 30 * 24 * 60 * 60 * 1000;

// `beforeinstallprompt` can fire before the user logs in, so it is captured at module load
// (App is imported eagerly) and exposed to the component as an external store.
let deferredPrompt = null;
const listeners = new Set();
const emit = () => listeners.forEach((listener) => listener());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    emit();
  });
}

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const getSnapshot = () => deferredPrompt;
const getServerSnapshot = () => null;

const isStandalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;

const isIos = () =>
  /iphone|ipad|ipod/i.test(window.navigator.userAgent) ||
  (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);

const readDismissed = () => {
  try {
    const value = Number(window.localStorage.getItem(STORAGE_KEY));
    return Boolean(value) && Date.now() - value < SNOOZE_MS;
  } catch {
    return false;
  }
};

const writeDismissed = () => {
  try {
    window.localStorage.setItem(STORAGE_KEY, String(Date.now()));
  } catch {
    // storage unavailable (private mode); the banner just comes back next time
  }
};

const InstallPrompt = () => {
  const t = useTranslation();
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up('md'));

  const promptEvent = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [dismissed, setDismissed] = useState(readDismissed);
  const [standalone] = useState(isStandalone);
  const [ios] = useState(isIos);

  let mode = null;
  if (promptEvent) {
    mode = 'prompt';
  } else if (ios) {
    mode = 'ios';
  }
  const open = !dismissed && !standalone && mode != null;

  const handleDismiss = () => {
    writeDismissed();
    setDismissed(true);
  };

  const handleInstall = async () => {
    promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    deferredPrompt = null;
    emit();
    if (outcome !== 'accepted') {
      handleDismiss();
    }
  };

  return (
    <Slide direction="up" in={open} mountOnEnter unmountOnExit>
      <Paper
        elevation={8}
        role="dialog"
        aria-label={t('pwaInstallTitle')}
        sx={{
          position: 'fixed',
          zIndex: theme.zIndex.snackbar,
          left: desktop ? 'auto' : 12,
          right: 12,
          bottom: desktop ? 16 : 'calc(56px + 12px + env(safe-area-inset-bottom, 0px))',
          maxWidth: desktop ? 380 : 'none',
          p: 2,
          display: 'flex',
          gap: 1.5,
          alignItems: 'flex-start',
          borderRadius: 3,
        }}
      >
        <Box
          component="img"
          src="/pwa-64x64.png"
          alt=""
          sx={{ width: 40, height: 40, borderRadius: 2, flexShrink: 0 }}
        />
        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.3 }}>
            {t('pwaInstallTitle')}
          </Typography>
          {mode === 'ios' ? (
            <Typography variant="body2" color="textSecondary" sx={{ mt: 0.5 }}>
              {t('pwaInstallIosStep1')}{' '}
              <IosShareIcon fontSize="inherit" sx={{ verticalAlign: 'text-bottom' }} />{' '}
              <strong>{t('pwaInstallIosShare')}</strong>
              {', '}
              {t('pwaInstallIosStep2')}{' '}
              <AddToHomeScreenIcon fontSize="inherit" sx={{ verticalAlign: 'text-bottom' }} />{' '}
              <strong>{t('pwaInstallIosAddToHome')}</strong>.
            </Typography>
          ) : (
            <>
              <Typography variant="body2" color="textSecondary" sx={{ mt: 0.5 }}>
                {t('pwaInstallMessage')}
              </Typography>
              <Box sx={{ display: 'flex', gap: 1, mt: 1.5 }}>
                <Button variant="contained" size="small" onClick={handleInstall}>
                  {t('pwaInstall')}
                </Button>
                <Button size="small" color="inherit" onClick={handleDismiss}>
                  {t('pwaNotNow')}
                </Button>
              </Box>
            </>
          )}
        </Box>
        <IconButton
          size="small"
          edge="end"
          aria-label={t('sharedHide')}
          onClick={handleDismiss}
          sx={{ mt: -0.5, mr: -0.5 }}
        >
          <CloseIcon fontSize="small" />
        </IconButton>
      </Paper>
    </Slide>
  );
};

export default InstallPrompt;
