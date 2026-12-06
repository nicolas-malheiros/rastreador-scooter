import { Fragment, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Container,
  Divider,
  IconButton,
  List,
  ListItem,
  ListItemText,
  Snackbar,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import AutorenewIcon from '@mui/icons-material/Autorenew';
import BlockIcon from '@mui/icons-material/Block';
import PlayCircleOutlineIcon from '@mui/icons-material/PlayCircleOutlined';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import TuneIcon from '@mui/icons-material/Tune';
import LinkOffIcon from '@mui/icons-material/LinkOff';
import AddLinkIcon from '@mui/icons-material/AddLink';
import PageLayout from '../common/components/PageLayout';
import SettingsMenu from '../settings/components/SettingsMenu';
import { useAsyncTask, useCatch } from '../reactHelper';
import { useAdministrator, useManager } from '../common/util/permissions';
import {
  fetchUser,
  fetchUserDevices,
  linkDeviceByImei,
  unlinkDevice,
  updateUser,
} from './clientsApi';
import {
  describeExpiration,
  formatBRL,
  formatDate,
  getAttributes,
  getBillingCycle,
  getMonthlyValue,
  getPlanPrice,
  getStatus,
  planLabel,
  whatsappLink,
} from './subscription';
import { WHATSAPP_GREEN } from './plans';
import useAdminTranslation from './components/useAdminTranslation';
import StatusChip from './components/StatusChip';
import PlanFields from './components/PlanFields';
import ClientActionDialog, {
  ACTION_REACTIVATE,
  ACTION_RENEW,
  ACTION_SUSPEND,
} from './components/ClientActionDialog';

const formFromClient = (client) => {
  const attributes = getAttributes(client);
  return {
    name: client.name || '',
    phone: client.phone || '',
    plan: planLabel(client),
    planPrice: attributes.planPrice ?? getPlanPrice(client),
    billingCycle: getBillingCycle(client),
    deviceLimit: client.deviceLimit,
    expirationTime: client.expirationTime,
    notes: attributes.notes || '',
  };
};

const Info = ({ label, value }) => (
  <Box sx={{ minWidth: 0 }}>
    <Typography variant="caption" color="textSecondary" component="div">
      {label}
    </Typography>
    <Typography variant="body2" fontWeight={600} noWrap>
      {value || '—'}
    </Typography>
  </Box>
);

const SectionCard = ({ title, children }) => (
  <Card
    elevation={0}
    sx={{
      borderRadius: (theme) => `${theme.malveon.radius.card}px`,
      border: 1,
      borderColor: 'divider',
    }}
  >
    <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {title && (
        <Typography variant="subtitle1" fontWeight={700}>
          {title}
        </Typography>
      )}
      {children}
    </CardContent>
  </Card>
);

const ClientPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const t = useAdminTranslation();

  const admin = useAdministrator();
  const manager = useManager();

  const [client, setClient] = useState(null);
  const [form, setForm] = useState(null);
  const [devices, setDevices] = useState(null);
  const [pending, setPending] = useState(null);
  const [message, setMessage] = useState(null);
  const [saving, setSaving] = useState(false);
  const [imei, setImei] = useState('');
  const [deviceName, setDeviceName] = useState('');
  const [linking, setLinking] = useState(false);

  useAsyncTask(
    async ({ signal }) => {
      if (!manager) {
        return;
      }
      const [user, userDevices] = await Promise.all([
        fetchUser(id, signal),
        fetchUserDevices(id, signal),
      ]);
      setClient(user);
      setForm(formFromClient(user));
      setDevices(userDevices);
    },
    [id, manager],
  );

  const applyResult = (result) => {
    setClient(result);
    setForm(formFromClient(result));
  };

  const handleSave = useCatch(async () => {
    setSaving(true);
    try {
      const result = await updateUser(id, (current) => ({
        ...current,
        name: form.name,
        phone: form.phone,
        expirationTime: form.expirationTime,
        ...(admin ? { deviceLimit: form.deviceLimit } : {}),
        attributes: {
          ...getAttributes(current),
          plan: form.plan,
          planPrice: form.planPrice === '' ? 0 : Number(form.planPrice),
          billingCycle: form.billingCycle,
          notes: form.notes,
        },
      }));
      applyResult(result);
      setMessage(t('subscriptionSaved'));
    } finally {
      setSaving(false);
    }
  });

  const handleLink = useCatch(async () => {
    setLinking(true);
    try {
      const device = await linkDeviceByImei({
        userId: Number(id),
        uniqueId: imei,
        name: deviceName,
        admin,
      });
      setDevices((previous) =>
        previous.some((item) => item.id === device.id) ? previous : [...previous, device],
      );
      setImei('');
      setDeviceName('');
      setMessage(t('subscriptionDeviceLinked'));
    } finally {
      setLinking(false);
    }
  });

  const handleUnlink = useCatch(async (deviceId) => {
    await unlinkDevice(Number(id), deviceId);
    setDevices((previous) => previous.filter((item) => item.id !== deviceId));
  });

  const handleDone = (result, action) => {
    applyResult(result);
    setPending(null);
    setMessage(
      {
        [ACTION_RENEW]: t('subscriptionRenewed', { date: formatDate(result.expirationTime) }),
        [ACTION_SUSPEND]: t('subscriptionSuspended'),
        [ACTION_REACTIVATE]: t('subscriptionReactivated'),
      }[action],
    );
  };

  const status = client ? getStatus(client) : null;
  const attributes = getAttributes(client);
  const limit = client?.deviceLimit;
  const limitReached = devices && limit >= 0 && devices.length >= limit;

  return (
    <PageLayout menu={<SettingsMenu />} breadcrumbs={['admTitle', 'adminClient']}>
      {!client ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
          <CircularProgress />
        </Box>
      ) : (
        <Container maxWidth="sm" sx={{ py: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <SectionCard>
            <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="h6" fontWeight={800} noWrap>
                  {client.name}
                </Typography>
                <Typography variant="body2" color="textSecondary" noWrap>
                  {client.email}
                </Typography>
                {client.phone && (
                  <Typography variant="body2" color="textSecondary" noWrap>
                    {client.phone}
                  </Typography>
                )}
              </Box>
              <StatusChip status={status} size="medium" />
            </Box>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(3, 1fr)' },
                gap: 2,
              }}
            >
              <Info label={t('subscriptionPlan')} value={planLabel(client)} />
              <Info
                label={t('subscriptionPlanPrice')}
                value={`${formatBRL(getPlanPrice(client))} / ${t(getBillingCycle(client) === 'yearly' ? 'subscriptionYearly' : 'subscriptionMonthly')}`}
              />
              <Info
                label={t('subscriptionMonthlyValue')}
                value={formatBRL(getMonthlyValue(client))}
              />
              <Info
                label={t('subscriptionExpiration')}
                value={formatDate(client.expirationTime) || t('subscriptionNoExpiration')}
              />
              <Info
                label={t('subscriptionLastPayment')}
                value={formatDate(attributes.lastPaymentAt)}
              />
              <Info
                label={t('subscriptionDevices')}
                value={`${devices ? devices.length : '…'} / ${limit === -1 ? '∞' : limit}`}
              />
            </Box>
            <Typography variant="body2" color="textSecondary">
              {describeExpiration(client, t)}
            </Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              <Button
                variant="contained"
                startIcon={<AutorenewIcon />}
                onClick={() => setPending(ACTION_RENEW)}
              >
                {t('subscriptionRenew')}
              </Button>
              {client.disabled ? (
                <Button
                  variant="outlined"
                  color="success"
                  startIcon={<PlayCircleOutlineIcon />}
                  onClick={() => setPending(ACTION_REACTIVATE)}
                >
                  {t('subscriptionReactivate')}
                </Button>
              ) : (
                <Button
                  variant="outlined"
                  color="error"
                  startIcon={<BlockIcon />}
                  onClick={() => setPending(ACTION_SUSPEND)}
                >
                  {t('subscriptionSuspend')}
                </Button>
              )}
              {client.phone && (
                <Button
                  variant="outlined"
                  startIcon={<WhatsAppIcon />}
                  href={whatsappLink(
                    client.phone,
                    t('subscriptionClientReminder', {
                      name: client.name,
                      date: formatDate(client.expirationTime),
                    }),
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  sx={{ color: WHATSAPP_GREEN, borderColor: WHATSAPP_GREEN }}
                >
                  {t('subscriptionContact')}
                </Button>
              )}
              <Button
                color="inherit"
                startIcon={<TuneIcon />}
                onClick={() => navigate(`/settings/user/${client.id}`)}
              >
                {t('subscriptionAdvanced')}
              </Button>
            </Box>
          </SectionCard>

          <SectionCard title={t('subscriptionEditTitle')}>
            <TextField
              label={t('sharedName')}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              fullWidth
            />
            <TextField
              label={t('sharedPhone')}
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              slotProps={{ htmlInput: { inputMode: 'tel' } }}
              fullWidth
            />
            <PlanFields value={form} onChange={setForm} admin={admin} />
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
              <Button onClick={() => setForm(formFromClient(client))} disabled={saving}>
                {t('sharedCancel')}
              </Button>
              <Button variant="contained" onClick={handleSave} disabled={saving || !form.name}>
                {t('sharedSave')}
              </Button>
            </Box>
          </SectionCard>

          <SectionCard title={t('subscriptionDevices')}>
            {devices === null && <CircularProgress size={20} />}
            {devices && devices.length === 0 && (
              <Typography variant="body2" color="textSecondary">
                {t('subscriptionNoDevices')}
              </Typography>
            )}
            {devices && devices.length > 0 && (
              <List dense disablePadding>
                {devices.map((device, index) => (
                  <Fragment key={device.id}>
                    {index > 0 && <Divider component="li" />}
                    <ListItem
                      disableGutters
                      secondaryAction={
                        <Tooltip title={t('subscriptionUnlink')}>
                          <IconButton edge="end" onClick={() => handleUnlink(device.id)}>
                            <LinkOffIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      }
                    >
                      <ListItemText primary={device.name} secondary={device.uniqueId} />
                    </ListItem>
                  </Fragment>
                ))}
              </List>
            )}
            <Divider />
            <Typography variant="subtitle2">{t('subscriptionLinkDevice')}</Typography>
            <TextField
              label={t('subscriptionImei')}
              value={imei}
              onChange={(e) => setImei(e.target.value)}
              slotProps={{ htmlInput: { inputMode: 'numeric' } }}
              fullWidth
            />
            <TextField
              label={t('subscriptionDeviceName')}
              value={deviceName}
              onChange={(e) => setDeviceName(e.target.value)}
              fullWidth
            />
            {limitReached && (
              <Typography variant="caption" color="warning.main">
                {t('subscriptionLimitReached')}
              </Typography>
            )}
            <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Button
                variant="outlined"
                startIcon={<AddLinkIcon />}
                onClick={handleLink}
                disabled={linking || !imei.trim()}
              >
                {t('subscriptionLinkDevice')}
              </Button>
            </Box>
          </SectionCard>
        </Container>
      )}
      <ClientActionDialog
        action={pending}
        client={client}
        onClose={() => setPending(null)}
        onDone={handleDone}
      />
      <Snackbar
        open={Boolean(message)}
        autoHideDuration={4000}
        onClose={() => setMessage(null)}
        message={message}
      />
    </PageLayout>
  );
};

export default ClientPage;
