import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  IconButton,
  Link,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Snackbar,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import CountryFlag from 'react-country-flag';
import CloseIcon from '@mui/icons-material/Close';
import VpnLockIcon from '@mui/icons-material/VpnLock';
import QrCode2Icon from '@mui/icons-material/QrCode2';
import TranslateIcon from '@mui/icons-material/Translate';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { sessionActions } from '../store';
import { useLocalization, useTranslation } from '../common/components/LocalizationProvider';
import LoginLayout from './LoginLayout';
import usePersistedState from '../common/util/usePersistedState';
import {
  generateLoginToken,
  handleLoginTokenListeners,
  nativeEnvironment,
  nativePostMessage,
} from '../common/components/NativeInterface';
import LogoImage from './LogoImage';
import { useCatch } from '../reactHelper';
import QrCodeDialog from '../common/components/QrCodeDialog';
import PasswordField from '../common/components/PasswordField';
import { SUPPORT_WHATSAPP } from '../admin/plans';

// Destino depois do login. Nunca volta para uma tela de autenticação (achado 16: depois de
// "Sair", o App gravava /login como destino e o login seguinte ficava preso em /login).
const AUTH_PATHS = /^\/(login|register|reset-password|change-server)(\/|\?|$)/;
export const takePostLoginTarget = () => {
  const target = window.sessionStorage.getItem('postLogin');
  window.sessionStorage.removeItem('postLogin');
  return target && target.startsWith('/') && !AUTH_PATHS.test(target) ? target : '/';
};

const LoginPage = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const t = useTranslation();

  const { languages, language, setLocalLanguage } = useLocalization();

  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [email, setEmail] = usePersistedState('loginEmail', '');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [showServerTooltip, setShowServerTooltip] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [languageAnchor, setLanguageAnchor] = useState(null);

  const registrationEnabled = useSelector((state) => state.session.server.registration);
  const languageEnabled = useSelector((state) => {
    const attributes = state.session.server.attributes;
    return !attributes.language && !attributes['ui.disableLoginLanguage'];
  });
  const changeEnabled = useSelector((state) => !state.session.server.attributes.disableChange);
  const emailEnabled = useSelector((state) => state.session.server.emailEnabled);
  const openIdEnabled = useSelector((state) => state.session.server.openIdEnabled);
  const openIdForced = useSelector(
    (state) => state.session.server.openIdEnabled && state.session.server.openIdForce,
  );
  const [codeEnabled, setCodeEnabled] = useState(false);

  const [announcementShown, setAnnouncementShown] = useState(false);
  const announcement = useSelector((state) => state.session.server.announcement);

  const canSubmit = email && password && (!codeEnabled || code) && !submitting;

  const handlePasswordLogin = async () => {
    if (!canSubmit) return;
    setError(null);
    setSubmitting(true);
    try {
      const query = `email=${encodeURIComponent(email)}&password=${encodeURIComponent(password)}`;
      const response = await fetch('/api/session', {
        method: 'POST',
        body: new URLSearchParams(code.length ? `${query}&code=${code}` : query),
      });
      if (response.ok) {
        const user = await response.json();
        generateLoginToken();
        dispatch(sessionActions.updateUser(user));
        navigate(takePostLoginTarget(), { replace: true });
      } else if (response.status === 401 && response.headers.get('WWW-Authenticate') === 'TOTP') {
        setCodeEnabled(true);
      } else {
        setError('credentials');
        setPassword('');
      }
    } catch {
      setError('connection');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTokenLogin = useCatch(async (token) => {
    const response = await fetch(`/api/session?token=${encodeURIComponent(token)}`);
    if (response.ok) {
      const user = await response.json();
      dispatch(sessionActions.updateUser(user));
      navigate(takePostLoginTarget(), { replace: true });
    } else if (response.status === 401) {
      nativePostMessage('logout');
    }
  });

  const handleTokenLoginRef = useRef(handleTokenLogin);
  handleTokenLoginRef.current = handleTokenLogin;

  const handleOpenIdLogin = () => {
    document.location = '/api/session/openid/auth';
  };

  const handleForgot = () => {
    if (emailEnabled) {
      navigate('/reset-password');
    } else {
      const text = encodeURIComponent(t('uxLoginForgotMessage'));
      window.open(`https://wa.me/${SUPPORT_WHATSAPP}?text=${text}`, '_blank', 'noopener');
    }
  };

  useEffect(() => nativePostMessage('authentication'), []);

  useEffect(() => {
    const listener = (token) => handleTokenLoginRef.current(token);
    handleLoginTokenListeners.add(listener);
    return () => handleLoginTokenListeners.delete(listener);
  }, []);

  useEffect(() => {
    if (window.localStorage.getItem('hostname') !== window.location.hostname) {
      window.localStorage.setItem('hostname', window.location.hostname);
      setShowServerTooltip(true);
    }
  }, []);

  return (
    <LoginLayout onSubmit={handlePasswordLogin}>
      <Box
        sx={{
          position: 'fixed',
          top: 'calc(12px + env(safe-area-inset-top, 0px))',
          right: 12,
          display: 'flex',
          gap: 0.5,
        }}
      >
        {nativeEnvironment && changeEnabled && (
          <IconButton
            aria-label={t('settingsServer')}
            onClick={() => navigate('/change-server')}
            sx={{ color: 'text.secondary' }}
          >
            <Tooltip
              title={`${t('settingsServer')}: ${window.location.hostname}`}
              open={showServerTooltip}
              arrow
            >
              <VpnLockIcon />
            </Tooltip>
          </IconButton>
        )}
        {nativeEnvironment && (
          <IconButton
            aria-label="QR"
            onClick={() => setShowQr(true)}
            sx={{ color: 'text.secondary' }}
          >
            <QrCode2Icon />
          </IconButton>
        )}
        {languageEnabled && (
          <Tooltip title={t('uxLoginLanguage')}>
            <IconButton
              aria-label={t('uxLoginLanguage')}
              onClick={(event) => setLanguageAnchor(event.currentTarget)}
              sx={{ color: 'text.secondary' }}
            >
              <TranslateIcon />
            </IconButton>
          </Tooltip>
        )}
      </Box>
      <Menu
        anchorEl={languageAnchor}
        open={Boolean(languageAnchor)}
        onClose={() => setLanguageAnchor(null)}
        slotProps={{ paper: { sx: { maxHeight: 360 } } }}
      >
        {Object.entries(languages).map(([code, it]) => (
          <MenuItem
            key={code}
            selected={code === language}
            onClick={() => {
              setLocalLanguage(code);
              setLanguageAnchor(null);
            }}
          >
            <ListItemIcon>
              <CountryFlag countryCode={it.country} svg />
            </ListItemIcon>
            <ListItemText>{it.name}</ListItemText>
          </MenuItem>
        ))}
      </Menu>

      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', mb: 4 }}>
        <LogoImage size={52} />
        <Typography color="text.secondary" sx={{ mt: 2, textAlign: 'center' }}>
          {t('uxLoginTagline')}
        </Typography>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {error && (
          <Alert severity="error" variant="filled" sx={{ borderRadius: 3 }}>
            {error === 'connection' ? t('uxLoginConnectionError') : t('uxLoginError')}
          </Alert>
        )}
        {!openIdForced && (
          <>
            <TextField
              required
              size="medium"
              error={error === 'credentials'}
              label={t('userEmail')}
              name="email"
              type="email"
              value={email}
              autoComplete="email"
              autoFocus={!email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <PasswordField
              required
              size="medium"
              error={error === 'credentials'}
              label={t('userPassword')}
              name="password"
              value={password}
              autoComplete="current-password"
              autoFocus={!!email}
              onChange={(e) => setPassword(e.target.value)}
            />
            {codeEnabled && (
              <TextField
                required
                size="medium"
                label={t('loginTotpCode')}
                name="code"
                value={code}
                type="number"
                autoFocus
                onChange={(e) => setCode(e.target.value)}
              />
            )}
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: -1 }}>
              <Link
                component="button"
                type="button"
                onClick={handleForgot}
                underline="hover"
                sx={{
                  fontWeight: 600,
                  fontSize: '0.875rem',
                  minHeight: 44,
                  px: 0.5,
                  display: 'inline-flex',
                  alignItems: 'center',
                }}
              >
                {t('uxLoginForgot')}
              </Link>
            </Box>
            <Button type="submit" variant="contained" size="large" fullWidth disabled={!canSubmit}>
              {t('loginLogin')}
            </Button>
          </>
        )}
        {openIdEnabled && (
          <Button
            onClick={handleOpenIdLogin}
            variant={openIdForced ? 'contained' : 'outlined'}
            size="large"
            fullWidth
          >
            {t('loginOpenId')}
          </Button>
        )}
        {!openIdForced && registrationEnabled && (
          <Typography color="text.secondary" sx={{ textAlign: 'center', mt: 1 }}>
            {t('uxLoginNoAccount')}{' '}
            <Link
              component="button"
              type="button"
              onClick={() => navigate('/register')}
              underline="hover"
              sx={{
                fontWeight: 600,
                fontSize: 'inherit',
                minHeight: 44,
                px: 0.5,
                display: 'inline-flex',
                alignItems: 'center',
                verticalAlign: 'middle',
              }}
            >
              {t('loginRegister')}
            </Link>
          </Typography>
        )}
      </Box>

      <QrCodeDialog open={showQr} onClose={() => setShowQr(false)} />
      <Snackbar
        open={!!announcement && !announcementShown}
        message={announcement}
        action={
          <IconButton size="small" color="inherit" onClick={() => setAnnouncementShown(true)}>
            <CloseIcon fontSize="small" />
          </IconButton>
        }
      />
    </LoginLayout>
  );
};

export default LoginPage;
