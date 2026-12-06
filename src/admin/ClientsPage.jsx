import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  Box,
  Card,
  CardActionArea,
  CardActions,
  CircularProgress,
  IconButton,
  InputAdornment,
  Snackbar,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import SearchIcon from '@mui/icons-material/Search';
import AutorenewIcon from '@mui/icons-material/Autorenew';
import BlockIcon from '@mui/icons-material/Block';
import PlayCircleOutlineIcon from '@mui/icons-material/PlayCircleOutlined';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import CardMembershipIcon from '@mui/icons-material/CardMembershipOutlined';
import EmptyState from '../common/components/EmptyState';
import PageLayout from '../common/components/PageLayout';
import SettingsMenu from '../settings/components/SettingsMenu';
import CollectionFab from '../settings/components/CollectionFab';
import { useAsyncTask } from '../reactHelper';
import { useManager } from '../common/util/permissions';
import { fetchDeviceCounts, fetchUsers } from './clientsApi';
import {
  compareClients,
  computeSummary,
  describeExpiration,
  formatBRL,
  formatDate,
  getAttributes,
  getPlanPrice,
  getStatus,
  planLabel,
  matchesKeyword,
  STATUS_EXPIRED,
  STATUS_EXPIRING,
  STATUS_SUSPENDED,
  STATUS_LABEL_KEYS,
  STATUSES,
  whatsappLink,
} from './subscription';
import { WHATSAPP_GREEN } from './plans';
import useAdminTranslation from './components/useAdminTranslation';
import StatusChip from './components/StatusChip';
import SummaryCards from './components/SummaryCards';
import ClientActionDialog, {
  ACTION_REACTIVATE,
  ACTION_RENEW,
  ACTION_SUSPEND,
} from './components/ClientActionDialog';

const DeviceCount = ({ count, limit }) => {
  if (count === undefined) {
    return <CircularProgress size={12} />;
  }
  const limitText = limit === -1 || limit === undefined ? '∞' : limit;
  const over = limit >= 0 && count !== null && count > limit;
  return (
    <Typography component="span" variant="body2" color={over ? 'error' : 'inherit'}>
      {count === null ? '?' : count} / {limitText}
    </Typography>
  );
};

// Ferramenta de trabalho: alvo menor que o do app do cliente, mas com pelo menos 36px.
const ACTION_BUTTON_SX = { width: 36, height: 36 };

const ClientActions = ({ client, onAction, t }) => {
  const suspended = client.disabled;
  return (
    <>
      <Tooltip title={t('subscriptionRenew')}>
        <IconButton
          size="small"
          color="primary"
          onClick={() => onAction(ACTION_RENEW, client)}
          sx={ACTION_BUTTON_SX}
        >
          <AutorenewIcon fontSize="small" />
        </IconButton>
      </Tooltip>
      <Tooltip title={suspended ? t('subscriptionReactivate') : t('subscriptionSuspend')}>
        <IconButton
          size="small"
          color={suspended ? 'success' : 'default'}
          sx={ACTION_BUTTON_SX}
          onClick={() => onAction(suspended ? ACTION_REACTIVATE : ACTION_SUSPEND, client)}
        >
          {suspended ? <PlayCircleOutlineIcon fontSize="small" /> : <BlockIcon fontSize="small" />}
        </IconButton>
      </Tooltip>
      {client.phone && (
        <Tooltip title={t('subscriptionContact')}>
          <IconButton
            size="small"
            component="a"
            href={whatsappLink(
              client.phone,
              t('subscriptionClientReminder', {
                name: client.name,
                date: formatDate(client.expirationTime),
              }),
            )}
            target="_blank"
            rel="noopener noreferrer"
            sx={{ ...ACTION_BUTTON_SX, color: WHATSAPP_GREEN }}
          >
            <WhatsAppIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      )}
    </>
  );
};

const ClientsPage = () => {
  const navigate = useNavigate();
  const theme = useTheme();
  const t = useAdminTranslation();
  const desktop = useMediaQuery(theme.breakpoints.up('md'));

  const manager = useManager();
  const currentUserId = useSelector((state) => state.session.user.id);

  const [users, setUsers] = useState(null);
  const [deviceCounts, setDeviceCounts] = useState({});
  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState(null);
  const [pending, setPending] = useState(null);
  const [message, setMessage] = useState(null);

  useAsyncTask(
    async ({ signal }) => {
      if (!manager) {
        return;
      }
      const all = await fetchUsers(signal);
      const clients = all.filter(
        (user) => user.id !== currentUserId && !user.administrator && !user.temporary,
      );
      setUsers(clients);
      await fetchDeviceCounts(
        clients.map((user) => user.id),
        signal,
        (userId, count) => setDeviceCounts((previous) => ({ ...previous, [userId]: count })),
      );
    },
    [manager, currentUserId],
  );

  const summary = useMemo(() => computeSummary(users || []), [users]);

  const statusCounts = useMemo(() => {
    const counts = {};
    (users || []).forEach((user) => {
      const status = getStatus(user);
      counts[status] = (counts[status] || 0) + 1;
    });
    return counts;
  }, [users]);

  const visible = useMemo(
    () =>
      (users || [])
        .filter((user) => matchesKeyword(user, keyword))
        .filter((user) => !statusFilter || getStatus(user) === statusFilter)
        .sort(compareClients),
    [users, keyword, statusFilter],
  );

  const handleDone = (result, action) => {
    setUsers((previous) => previous.map((user) => (user.id === result.id ? result : user)));
    setPending(null);
    setMessage(
      {
        [ACTION_RENEW]: t('subscriptionRenewed', { date: formatDate(result.expirationTime) }),
        [ACTION_SUSPEND]: t('subscriptionSuspended'),
        [ACTION_REACTIVATE]: t('subscriptionReactivated'),
      }[action],
    );
  };

  const onAction = (action, client) => setPending({ action, client });
  const openClient = (client) => navigate(`/admin/clients/${client.id}`);

  const expirationColor = (status) => {
    if (status === STATUS_EXPIRED) return 'error';
    if (status === STATUS_EXPIRING) return 'warning.main';
    return 'textSecondary';
  };

  const renderTable = () => (
    <Table size="small" sx={{ mb: 10 }}>
      <TableHead>
        <TableRow>
          <TableCell>{t('sharedName')}</TableCell>
          <TableCell>{t('sharedPhone')}</TableCell>
          <TableCell>{t('subscriptionPlan')}</TableCell>
          <TableCell>{t('subscriptionExpiration')}</TableCell>
          <TableCell>{t('subscriptionStatus')}</TableCell>
          <TableCell>{t('subscriptionDevices')}</TableCell>
          <TableCell sx={{ width: '1%' }} />
        </TableRow>
      </TableHead>
      <TableBody>
        {visible.map((client) => {
          const status = getStatus(client);
          const attributes = getAttributes(client);
          return (
            <TableRow
              key={client.id}
              hover
              sx={{ cursor: 'pointer', opacity: status === STATUS_SUSPENDED ? 0.65 : 1 }}
              onClick={() => openClient(client)}
            >
              <TableCell>
                <Typography variant="body2" fontWeight={600}>
                  {client.name}
                </Typography>
                <Typography variant="caption" color="textSecondary">
                  {client.email}
                </Typography>
              </TableCell>
              <TableCell>{client.phone}</TableCell>
              <TableCell>
                <Typography variant="body2">{planLabel(client) || '—'}</Typography>
                {attributes.plan && (
                  <Typography variant="caption" color="textSecondary">
                    {formatBRL(getPlanPrice(client))}
                  </Typography>
                )}
              </TableCell>
              <TableCell>
                <Typography variant="body2">{formatDate(client.expirationTime) || '—'}</Typography>
                <Typography variant="caption" color={expirationColor(status)}>
                  {describeExpiration(client, t)}
                </Typography>
              </TableCell>
              <TableCell>
                <StatusChip status={status} />
              </TableCell>
              <TableCell>
                <DeviceCount count={deviceCounts[client.id]} limit={client.deviceLimit} />
              </TableCell>
              <TableCell
                padding="none"
                sx={{ whiteSpace: 'nowrap', pr: 1 }}
                onClick={(e) => e.stopPropagation()}
              >
                <ClientActions client={client} onAction={onAction} t={t} />
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );

  const renderCards = () => (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, px: 2, pb: 12 }}>
      {visible.map((client) => {
        const status = getStatus(client);
        return (
          <Card
            key={client.id}
            elevation={0}
            sx={{
              borderRadius: `${theme.malveon.radius.card}px`,
              border: `1px solid ${theme.palette.divider}`,
              opacity: status === STATUS_SUSPENDED ? 0.7 : 1,
            }}
          >
            <CardActionArea onClick={() => openClient(client)} sx={{ p: 1.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="subtitle2" fontWeight={700} noWrap>
                    {client.name}
                  </Typography>
                  <Typography variant="caption" color="textSecondary" noWrap component="div">
                    {client.phone || client.email}
                  </Typography>
                </Box>
                <StatusChip status={status} />
              </Box>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr 1fr',
                  gap: 1,
                  mt: 1.5,
                }}
              >
                <Box>
                  <Typography variant="caption" color="textSecondary" component="div">
                    {t('subscriptionPlan')}
                  </Typography>
                  <Typography variant="body2" noWrap>
                    {planLabel(client) || '—'}
                  </Typography>
                </Box>
                <Box>
                  <Typography variant="caption" color="textSecondary" component="div">
                    {t('subscriptionExpiration')}
                  </Typography>
                  <Typography variant="body2" color={expirationColor(status)} noWrap>
                    {formatDate(client.expirationTime) || '—'}
                  </Typography>
                </Box>
                <Box>
                  <Typography variant="caption" color="textSecondary" component="div">
                    {t('subscriptionDevices')}
                  </Typography>
                  <DeviceCount count={deviceCounts[client.id]} limit={client.deviceLimit} />
                </Box>
              </Box>
            </CardActionArea>
            <CardActions sx={{ pt: 0, justifyContent: 'space-between' }}>
              <Typography variant="caption" color={expirationColor(status)} sx={{ pl: 1 }}>
                {describeExpiration(client, t)}
              </Typography>
              <Box>
                <ClientActions client={client} onAction={onAction} t={t} />
              </Box>
            </CardActions>
          </Card>
        );
      })}
    </Box>
  );

  return (
    <PageLayout menu={<SettingsMenu />} breadcrumbs={['admTitle', 'adminClients']}>
      <SummaryCards summary={summary} sx={{ px: 2, pt: 2 }} />
      <Box
        sx={{
          px: 2,
          pt: 2,
          pb: 1.5,
          display: 'flex',
          flexDirection: 'column',
          gap: 1.5,
          position: 'sticky',
          top: 0,
          zIndex: 2,
          backgroundColor: 'background.default',
        }}
      >
        <TextField
          size="small"
          placeholder={t('subscriptionSearch')}
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              ),
            },
          }}
        />
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          <StatusChip
            status="all"
            label={`${t('subscriptionAll')} (${users ? users.length : 0})`}
            selected={!statusFilter}
            onClick={() => setStatusFilter(null)}
          />
          {STATUSES.map((status) => (
            <StatusChip
              key={status}
              status={status}
              label={`${t(STATUS_LABEL_KEYS[status])} (${statusCounts[status] || 0})`}
              selected={statusFilter === status}
              onClick={() => setStatusFilter(statusFilter === status ? null : status)}
            />
          ))}
        </Box>
      </Box>
      {users === null && (
        <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
          <CircularProgress />
        </Box>
      )}
      {users !== null && visible.length === 0 && (
        <EmptyState
          icon={<CardMembershipIcon />}
          title={t('subscriptionEmpty')}
          description={
            keyword || statusFilter ? t('admClientsEmptyFilter') : t('admClientsEmptyText')
          }
          sx={{ minHeight: 'auto' }}
        />
      )}
      {users !== null && visible.length > 0 && (desktop ? renderTable() : renderCards())}
      <CollectionFab editPath="/admin/clients/new" disabled={!manager} />
      <ClientActionDialog
        action={pending?.action}
        client={pending?.client}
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

export default ClientsPage;
