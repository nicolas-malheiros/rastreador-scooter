import { List, ListSubheader } from '@mui/material';
import TuneIcon from '@mui/icons-material/Tune';
import PlaceIcon from '@mui/icons-material/PlaceOutlined';
import NotificationsIcon from '@mui/icons-material/NotificationsOutlined';
import FolderIcon from '@mui/icons-material/FolderOutlined';
import PersonIcon from '@mui/icons-material/PersonOutlined';
import SettingsIcon from '@mui/icons-material/SettingsOutlined';
import BuildIcon from '@mui/icons-material/BuildOutlined';
import PeopleIcon from '@mui/icons-material/PeopleOutlined';
import TodayIcon from '@mui/icons-material/TodayOutlined';
import SendIcon from '@mui/icons-material/SendOutlined';
import ElectricScooterIcon from '@mui/icons-material/ElectricScooterOutlined';
import PaymentIcon from '@mui/icons-material/PaymentOutlined';
import CampaignIcon from '@mui/icons-material/CampaignOutlined';
import CalculateIcon from '@mui/icons-material/CalculateOutlined';
import CardMembershipIcon from '@mui/icons-material/CardMembershipOutlined';
import AssessmentIcon from '@mui/icons-material/AssessmentOutlined';
import { useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useTranslation } from '../../common/components/LocalizationProvider';
import { useAdministrator, useManager, useRestriction } from '../../common/util/permissions';
import useFeatures from '../../common/util/useFeatures';
import MenuItem from '../../common/components/MenuItem';

const Subheader = ({ children }) => (
  <ListSubheader disableSticky sx={{ lineHeight: '36px', mt: 1 }}>
    {children}
  </ListSubheader>
);

// Menu do Modo administrador (Configurações avançadas). A conta do próprio usuário vive em /account.
const SettingsMenu = () => {
  const t = useTranslation();
  const location = useLocation();

  const readonly = useRestriction('readonly');
  const admin = useAdministrator();
  const manager = useManager();
  const userId = useSelector((state) => state.session.user.id);
  const billingLink = useSelector((state) => state.session.user.attributes.billingLink);

  const features = useFeatures();

  return (
    <List disablePadding sx={{ pb: 2 }}>
      {manager && (
        <>
          <Subheader>{t('admSectionClients')}</Subheader>
          <MenuItem
            title={t('adminClients')}
            link="/admin/clients"
            icon={<CardMembershipIcon />}
            selected={location.pathname.startsWith('/admin/clients')}
          />
          <MenuItem
            title={t('settingsUsers')}
            link="/settings/users"
            icon={<PeopleIcon />}
            selected={
              location.pathname.startsWith('/settings/user') &&
              location.pathname !== `/settings/user/${userId}`
            }
          />
          <MenuItem
            title={t('serverAnnouncement')}
            link="/settings/announcement"
            icon={<CampaignIcon />}
            selected={location.pathname === '/settings/announcement'}
          />
        </>
      )}
      {!readonly && admin && (
        <>
          <Subheader>{t('admSectionFleet')}</Subheader>
          <MenuItem
            title={t('deviceTitle')}
            link="/settings/devices"
            icon={<ElectricScooterIcon />}
            selected={location.pathname.startsWith('/settings/device')}
          />
          {!features.disableGroups && (
            <MenuItem
              title={t('settingsGroups')}
              link="/settings/groups"
              icon={<FolderIcon />}
              selected={location.pathname.startsWith('/settings/group')}
            />
          )}
          {!features.disableDrivers && (
            <MenuItem
              title={t('sharedDrivers')}
              link="/settings/drivers"
              icon={<PersonIcon />}
              selected={location.pathname.startsWith('/settings/driver')}
            />
          )}
          {!features.disableMaintenance && (
            <MenuItem
              title={t('sharedMaintenance')}
              link="/settings/maintenances"
              icon={<BuildIcon />}
              selected={location.pathname.startsWith('/settings/maintenance')}
            />
          )}
          {!features.disableSavedCommands && (
            <MenuItem
              title={t('sharedSavedCommands')}
              link="/settings/commands"
              icon={<SendIcon />}
              selected={location.pathname.startsWith('/settings/command')}
            />
          )}
        </>
      )}
      {!readonly && (
        <>
          <Subheader>{t('admSectionAlerts')}</Subheader>
          <MenuItem
            title={t('admTraccarNotifications')}
            link="/settings/notifications"
            icon={<NotificationsIcon />}
            selected={location.pathname.startsWith('/settings/notification')}
          />
          <MenuItem
            title={t('sharedGeofences')}
            link="/geofences"
            icon={<PlaceIcon />}
            selected={location.pathname.startsWith('/settings/geofence')}
          />
        </>
      )}
      <Subheader>{t('admSectionSystem')}</Subheader>
      <MenuItem
        title={t('admReports')}
        link="/reports/combined"
        icon={<AssessmentIcon />}
        selected={location.pathname.startsWith('/reports')}
      />
      <MenuItem
        title={t('sharedPreferences')}
        link="/settings/preferences"
        icon={<TuneIcon />}
        selected={location.pathname === '/settings/preferences'}
      />
      {!readonly && admin && (
        <>
          {!features.disableCalendars && (
            <MenuItem
              title={t('sharedCalendars')}
              link="/settings/calendars"
              icon={<TodayIcon />}
              selected={location.pathname.startsWith('/settings/calendar')}
            />
          )}
          {!features.disableComputedAttributes && (
            <MenuItem
              title={t('sharedComputedAttributes')}
              link="/settings/attributes"
              icon={<CalculateIcon />}
              selected={location.pathname.startsWith('/settings/attribute')}
            />
          )}
        </>
      )}
      {admin && (
        <MenuItem
          title={t('settingsServer')}
          link="/settings/server"
          icon={<SettingsIcon />}
          selected={location.pathname === '/settings/server'}
        />
      )}
      {billingLink && (
        <MenuItem title={t('userBilling')} link={billingLink} icon={<PaymentIcon />} />
      )}
    </List>
  );
};

export default SettingsMenu;
