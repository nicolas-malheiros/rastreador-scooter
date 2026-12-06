import { useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { Link as RouterLink } from 'react-router-dom';
import { Box, Card, CardActionArea, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import CardMembershipIcon from '@mui/icons-material/CardMembershipOutlined';
import ElectricScooterIcon from '@mui/icons-material/ElectricScooterOutlined';
import PeopleIcon from '@mui/icons-material/PeopleOutlined';
import AssessmentIcon from '@mui/icons-material/AssessmentOutlined';
import TuneIcon from '@mui/icons-material/TuneOutlined';
import DnsIcon from '@mui/icons-material/DnsOutlined';
import CampaignIcon from '@mui/icons-material/CampaignOutlined';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import PageLayout from '../common/components/PageLayout';
import SettingsMenu from '../settings/components/SettingsMenu';
import { useTranslation } from '../common/components/LocalizationProvider';
import { useAdministrator } from '../common/util/permissions';
import { useAsyncTask } from '../reactHelper';
import { fetchUsers } from './clientsApi';
import { computeSummary } from './subscription';
import FleetKpis from './components/FleetKpis';
import SummaryCards from './components/SummaryCards';

const SectionTitle = ({ children }) => {
  const { malveon } = useTheme();
  return (
    <Typography
      component="h2"
      sx={{
        fontSize: malveon.typography.size.md,
        fontWeight: malveon.typography.weight.semibold,
        mb: 1.5,
      }}
    >
      {children}
    </Typography>
  );
};

const HubCard = ({ icon, title, description, to }) => {
  const theme = useTheme();
  const { malveon } = theme;
  return (
    <Card
      elevation={0}
      sx={{
        minWidth: 0,
        borderRadius: `${malveon.radius.card}px`,
        border: `1px solid ${malveon.surface.border}`,
        boxShadow: malveon.shadow.sm,
      }}
    >
      <CardActionArea
        component={RouterLink}
        to={to}
        sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 2, minHeight: 88 }}
      >
        <Box
          sx={{
            width: 48,
            height: 48,
            flexShrink: 0,
            borderRadius: `${malveon.radius.control}px`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'primary.main',
            backgroundColor: alpha(theme.palette.primary.main, 0.12),
          }}
        >
          {icon}
        </Box>
        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: malveon.typography.weight.semibold }}>{title}</Typography>
          <Typography variant="body2" color="text.secondary">
            {description}
          </Typography>
        </Box>
        <ChevronRightIcon color="action" />
      </CardActionArea>
    </Card>
  );
};

// Hub do Modo administrador: indicadores e atalhos para tudo o que é técnico (Traccar e SaaS).
const AdminHome = () => {
  const t = useTranslation();
  const admin = useAdministrator();
  const currentUserId = useSelector((state) => state.session.user.id);

  const [clients, setClients] = useState(null);

  useAsyncTask(
    async ({ signal }) => {
      const users = await fetchUsers(signal);
      setClients(
        users.filter((user) => user.id !== currentUserId && !user.administrator && !user.temporary),
      );
    },
    [currentUserId],
  );

  const summary = useMemo(() => clients && computeSummary(clients), [clients]);

  const cards = [
    {
      key: 'clients',
      icon: <CardMembershipIcon />,
      title: t('adminClients'),
      description: t('admHubClientsText'),
      to: '/admin/clients',
    },
    admin && {
      key: 'devices',
      icon: <ElectricScooterIcon />,
      title: t('deviceTitle'),
      description: t('admHubDevicesText'),
      to: '/settings/devices',
    },
    {
      key: 'users',
      icon: <PeopleIcon />,
      title: t('settingsUsers'),
      description: t('admHubUsersText'),
      to: '/settings/users',
    },
    {
      key: 'reports',
      icon: <AssessmentIcon />,
      title: t('admReports'),
      description: t('admHubReportsText'),
      to: '/reports/combined',
    },
    {
      key: 'settings',
      icon: <TuneIcon />,
      title: t('admSettings'),
      description: t('admHubSettingsText'),
      to: '/settings/preferences',
    },
    {
      key: 'announcement',
      icon: <CampaignIcon />,
      title: t('serverAnnouncement'),
      description: t('admHubAnnouncementText'),
      to: '/settings/announcement',
    },
    admin && {
      key: 'server',
      icon: <DnsIcon />,
      title: t('settingsServer'),
      description: t('admHubServerText'),
      to: '/settings/server',
    },
  ].filter(Boolean);

  return (
    <PageLayout menu={<SettingsMenu />} breadcrumbs={['admTitle']}>
      <Box
        sx={{
          width: '100%',
          maxWidth: 1080,
          mx: 'auto',
          p: { xs: 2, md: 3 },
          display: 'flex',
          flexDirection: 'column',
          gap: 3,
        }}
      >
        <Typography color="text.secondary">{t('admHomeIntro')}</Typography>
        <Box component="section">
          <SectionTitle>{t('admFleet')}</SectionTitle>
          <FleetKpis />
        </Box>
        {summary && (
          <Box component="section">
            <SectionTitle>{t('adminClients')}</SectionTitle>
            <SummaryCards summary={summary} />
          </Box>
        )}
        <Box component="section">
          <SectionTitle>{t('admTools')}</SectionTitle>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' },
              gap: 1.5,
            }}
          >
            {cards.map(({ key, ...card }) => (
              <HubCard key={key} {...card} />
            ))}
          </Box>
        </Box>
      </Box>
    </PageLayout>
  );
};

export default AdminHome;
