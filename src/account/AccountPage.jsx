import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link as RouterLink } from 'react-router-dom';
import {
  Avatar,
  Box,
  Button,
  Snackbar,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import PersonIcon from '@mui/icons-material/PersonOutlined';
import LockIcon from '@mui/icons-material/LockOutlined';
import ContrastIcon from '@mui/icons-material/ContrastOutlined';
import NotificationsIcon from '@mui/icons-material/NotificationsActiveOutlined';
import CardMembershipIcon from '@mui/icons-material/CardMembershipOutlined';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import ShieldIcon from '@mui/icons-material/AdminPanelSettingsOutlined';
import LogoutIcon from '@mui/icons-material/Logout';
import { useTranslation } from '../common/components/LocalizationProvider';
import { useManager } from '../common/util/permissions';
import { sessionActions } from '../store';
import { useCatch } from '../reactHelper';
import useAdminTranslation from '../admin/components/useAdminTranslation';
import StatusChip from '../admin/components/StatusChip';
import {
  describeExpiration,
  formatDate,
  getStatus,
  planLabel,
  supportWhatsappLink,
} from '../admin/subscription';
import { WHATSAPP_GREEN } from '../admin/plans';
import AppScreen from './components/AppScreen';
import { ListCard, ListRow } from './components/ListCard';
import ProfileDialog from './components/ProfileDialog';
import PasswordDialog from './components/PasswordDialog';
import saveUser from './saveUser';
import useLogout from '../common/util/useLogout';

const themeValue = (darkMode) => {
  if (darkMode === true) return 'dark';
  if (darkMode === false) return 'light';
  return 'system';
};

const initials = (name) =>
  (name || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

const AccountHeader = ({ user }) => {
  const theme = useTheme();
  const { malveon } = theme;
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 3, minWidth: 0 }}>
      <Avatar
        sx={{
          width: 64,
          height: 64,
          fontSize: malveon.typography.size.xl,
          fontWeight: malveon.typography.weight.bold,
          color: 'primary.main',
          bgcolor: alpha(theme.palette.primary.main, 0.14),
        }}
      >
        {initials(user.name)}
      </Avatar>
      <Box sx={{ minWidth: 0 }}>
        <Typography
          noWrap
          sx={{ fontSize: malveon.typography.size.lg, fontWeight: malveon.typography.weight.bold }}
        >
          {user.name}
        </Typography>
        <Typography noWrap color="text.secondary">
          {user.email}
        </Typography>
      </Box>
    </Box>
  );
};

const PushRow = () => {
  const t = useTranslation();
  const [status, setStatus] = useState(
    'Notification' in window ? Notification.permission : 'unsupported',
  );

  const enable = async () => {
    setStatus(await Notification.requestPermission());
  };

  const descriptions = {
    granted: 'accountPushOn',
    denied: 'accountPushBlocked',
    unsupported: 'accountPushUnsupported',
    default: 'accountPushOff',
  };

  return (
    <ListRow
      icon={<NotificationsIcon />}
      title={t('accountPushTitle')}
      description={t(descriptions[status] || descriptions.default)}
      end={
        status === 'default' && (
          <Button
            variant="contained"
            disableElevation
            onClick={enable}
            sx={{ minHeight: 44, flexShrink: 0 }}
          >
            {t('accountPushEnable')}
          </Button>
        )
      }
    />
  );
};

// Conta do cliente: perfil, senha, aparência, alertas no celular, assinatura, suporte e Sair.
const AccountPage = () => {
  const t = useTranslation();
  const tp = useAdminTranslation();
  const dispatch = useDispatch();
  const manager = useManager();
  const logout = useLogout();

  const user = useSelector((state) => state.session.user);
  const supportAttribute = useSelector((state) => state.session.server.attributes?.support);
  const readonly = Boolean(user.readonly);

  const [dialog, setDialog] = useState(null);
  const [message, setMessage] = useState(null);

  const handleTheme = useCatch(async (value) => {
    const darkMode = { dark: true, light: false }[value];
    const apply = (target) => {
      const attributes = { ...target.attributes };
      if (darkMode === undefined) {
        delete attributes.darkMode;
      } else {
        attributes.darkMode = darkMode;
      }
      return { ...target, attributes };
    };
    // muda na hora (o tema lê state.session.user) e grava no servidor em seguida
    dispatch(sessionActions.updateUser(apply(user)));
    dispatch(sessionActions.updateUser(await saveUser(user.id, apply)));
  });

  const hasSubscription = Boolean(user.expirationTime || user.attributes?.plan);
  const supportLink = supportAttribute || supportWhatsappLink(t('accountSupportMessage'));

  return (
    <AppScreen title={t('accountTitle')}>
      <AccountHeader user={user} />

      <ListCard title={t('accountSectionProfile')}>
        <ListRow
          icon={<PersonIcon />}
          title={t('accountProfile')}
          description={[user.name, user.phone].filter(Boolean).join(' · ')}
          onClick={readonly ? undefined : () => setDialog('profile')}
        />
        {!readonly && (
          <ListRow
            icon={<LockIcon />}
            title={t('accountChangePassword')}
            onClick={() => setDialog('password')}
          />
        )}
      </ListCard>

      <ListCard title={t('accountSectionPreferences')}>
        <ListRow icon={<ContrastIcon />} title={t('accountAppearance')}>
          <ToggleButtonGroup
            exclusive
            fullWidth
            size="small"
            value={themeValue(user.attributes?.darkMode)}
            onChange={(event, value) => value && handleTheme(value)}
            disabled={readonly}
            sx={{ mt: 1, mb: 0.5, pl: 6, '& .MuiToggleButton-root': { minHeight: 44 } }}
            aria-label={t('accountAppearance')}
          >
            <ToggleButton value="system">{t('accountThemeSystem')}</ToggleButton>
            <ToggleButton value="light">{t('accountThemeLight')}</ToggleButton>
            <ToggleButton value="dark">{t('accountThemeDark')}</ToggleButton>
          </ToggleButtonGroup>
        </ListRow>
        <PushRow />
      </ListCard>

      {hasSubscription && (
        <ListCard title={t('accountSectionSubscription')}>
          <ListRow
            icon={<CardMembershipIcon />}
            title={planLabel(user) || t('accountSubscription')}
            description={
              user.expirationTime
                ? `${tp('accountRenewsOn', { date: formatDate(user.expirationTime) })} · ${describeExpiration(user, tp)}`
                : tp('subscriptionNoExpiration')
            }
            end={<StatusChip status={getStatus(user)} />}
          />
        </ListCard>
      )}

      <ListCard title={t('accountSectionHelp')}>
        <ListRow
          icon={<WhatsAppIcon />}
          color={WHATSAPP_GREEN}
          title={t('accountSupport')}
          description={t('accountSupportText')}
          href={supportLink}
        />
      </ListCard>

      {manager && (
        <ListCard>
          <ListRow
            icon={<ShieldIcon />}
            title={t('admTitle')}
            description={t('accountAdminText')}
            component={RouterLink}
            to="/admin"
          />
        </ListCard>
      )}

      <ListCard>
        <ListRow
          icon={<LogoutIcon />}
          color="error.main"
          title={t('loginLogout')}
          onClick={logout}
          chevron={false}
        />
      </ListCard>

      <ProfileDialog
        open={dialog === 'profile'}
        onClose={() => setDialog(null)}
        onSaved={() => setMessage(t('accountSaved'))}
      />
      <PasswordDialog
        open={dialog === 'password'}
        onClose={() => setDialog(null)}
        onSaved={() => setMessage(t('accountPasswordSaved'))}
      />
      <Snackbar
        open={Boolean(message)}
        autoHideDuration={3000}
        onClose={() => setMessage(null)}
        message={message}
      />
    </AppScreen>
  );
};

export default AccountPage;
