import { useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import MapIcon from '@mui/icons-material/Map';
import MapOutlinedIcon from '@mui/icons-material/MapOutlined';
import HistoryIcon from '@mui/icons-material/History';
import NotificationsIcon from '@mui/icons-material/Notifications';
import NotificationsNoneIcon from '@mui/icons-material/NotificationsNone';
import PersonIcon from '@mui/icons-material/Person';
import PersonOutlineIcon from '@mui/icons-material/PersonOutlineOutlined';
import AdminPanelSettingsIcon from '@mui/icons-material/AdminPanelSettings';
import AdminPanelSettingsOutlinedIcon from '@mui/icons-material/AdminPanelSettingsOutlined';
import { useManager, useRestriction } from '../util/permissions';
import { selectUnreadAlertsCount } from '../../store/events';

// Seção ativa a partir da URL. 'admin' = Modo administrador (barra inferior escondida).
export const sectionFromPath = (pathname, userId) => {
  if (pathname === '/') return 'map';
  if (/^\/(history|replay)(\/|$)/.test(pathname)) return 'history';
  if (/^\/(alerts|geofences|event)(\/|$)/.test(pathname)) return 'alerts';
  if (pathname.startsWith('/account') || pathname === `/settings/user/${userId}`) return 'account';
  if (/^\/(admin|settings|reports)(\/|$)/.test(pathname)) return 'admin';
  return null;
};

// Itens da barra inferior (celular) e do trilho lateral (desktop): o mesmo conteúdo.
const useAppNavigation = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const userId = useSelector((state) => state.session.user?.id);
  const socket = useSelector((state) => state.session.socket);
  const alertCount = useSelector(selectUnreadAlertsCount);
  const disableReports = useRestriction('disableReports');
  const manager = useManager();

  const section = sectionFromPath(location.pathname, userId);

  const items = [
    {
      key: 'map',
      path: '/',
      labelKey: 'uxNavMap',
      icon: MapOutlinedIcon,
      activeIcon: MapIcon,
      dot: socket === false,
    },
    !disableReports && {
      key: 'history',
      path: '/history',
      labelKey: 'uxNavHistory',
      icon: HistoryIcon,
      activeIcon: HistoryIcon,
    },
    {
      key: 'alerts',
      path: '/alerts',
      labelKey: 'uxNavAlerts',
      icon: NotificationsNoneIcon,
      activeIcon: NotificationsIcon,
      badge: alertCount,
    },
    {
      key: 'account',
      path: '/account',
      labelKey: 'uxNavAccount',
      icon: PersonOutlineIcon,
      activeIcon: PersonIcon,
    },
  ].filter(Boolean);

  const adminItem = manager
    ? {
        key: 'admin',
        path: '/admin',
        labelKey: 'uxNavAdmin',
        icon: AdminPanelSettingsOutlinedIcon,
        activeIcon: AdminPanelSettingsIcon,
      }
    : null;

  const go = (key) => {
    const item = [...items, adminItem].find((it) => it?.key === key);
    if (item && (item.key !== section || location.pathname !== item.path)) navigate(item.path);
  };

  return { items, adminItem, section, go, isAdminArea: section === 'admin' };
};

export default useAppNavigation;
