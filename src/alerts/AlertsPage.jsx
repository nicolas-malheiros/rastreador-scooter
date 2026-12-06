import { useSearchParams } from 'react-router-dom';
import { Box, Tab, Tabs } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useTranslation } from '../common/components/LocalizationProvider';
import AppScreen from '../account/components/AppScreen';
import AlertsFeed from './AlertsFeed';
import AlertSwitches from './AlertSwitches';
import PlacesList from './PlacesList';

const TABS = ['activity', 'places', 'rules'];

// Alertas: o que aconteceu (feed), os Lugares e os interruptores "Me avise quando".
// A aba vem da URL (?tab=places), para o atalho "Lugares" do sheet abrir direto nela.
const AlertsPage = () => {
  const t = useTranslation();
  const { malveon } = useTheme();
  const [searchParams, setSearchParams] = useSearchParams();

  const tab = TABS.includes(searchParams.get('tab')) ? searchParams.get('tab') : 'activity';
  const setTab = (value) =>
    setSearchParams(value === 'activity' ? {} : { tab: value }, { replace: true });

  return (
    <AppScreen title={t('alertsTitle')}>
      <Box
        sx={{
          mb: 2,
          p: 0.5,
          borderRadius: `${malveon.radius.control + 4}px`,
          backgroundColor: 'action.hover',
        }}
      >
        <Tabs
          value={tab}
          onChange={(event, value) => setTab(value)}
          variant="fullWidth"
          slotProps={{ indicator: { sx: { display: 'none' } } }}
          sx={{
            minHeight: 44,
            '& .MuiTab-root': {
              minHeight: 44,
              borderRadius: `${malveon.radius.control}px`,
              fontWeight: malveon.typography.weight.semibold,
              color: 'text.secondary',
            },
            '& .MuiTab-root.Mui-selected': {
              color: 'text.primary',
              backgroundColor: 'background.paper',
              boxShadow: malveon.shadow.sm,
            },
          }}
        >
          <Tab value="activity" label={t('alertsTabActivity')} />
          <Tab value="places" label={t('sharedGeofences')} />
          <Tab value="rules" label={t('alertsTabRules')} />
        </Tabs>
      </Box>
      {tab === 'activity' && <AlertsFeed onOpenRules={() => setTab('rules')} />}
      {tab === 'places' && <PlacesList />}
      {tab === 'rules' && <AlertSwitches />}
    </AppScreen>
  );
};

export default AlertsPage;
