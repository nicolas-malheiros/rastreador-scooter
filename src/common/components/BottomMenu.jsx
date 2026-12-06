import {
  Badge,
  BottomNavigation,
  BottomNavigationAction,
  Paper,
  useMediaQuery,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useTranslation } from './LocalizationProvider';
import useAppNavigation from './useAppNavigation';

export const NavIcon = ({ item, active }) => {
  const Icon = active ? item.activeIcon : item.icon;
  if (item.badge) {
    return (
      <Badge color="error" badgeContent={item.badge} max={99} overlap="circular">
        <Icon />
      </Badge>
    );
  }
  return (
    <Badge color="error" variant="dot" overlap="circular" invisible={!item.dot}>
      <Icon />
    </Badge>
  );
};

// Barra inferior do celular: Mapa / Histórico / Alertas / Conta.
// No desktop não renderiza nada (o NavRail do App ocupa o lugar).
const BottomMenu = () => {
  const t = useTranslation();
  const theme = useTheme();
  const { malveon } = theme;
  const desktop = useMediaQuery(theme.breakpoints.up('md'));
  const { items, section, go } = useAppNavigation();

  if (desktop) return null;

  return (
    <Paper
      square
      elevation={0}
      sx={{
        pb: 'env(safe-area-inset-bottom, 0px)',
        borderTop: 1,
        borderColor: 'divider',
        boxShadow: malveon.shadow.sm,
      }}
    >
      <BottomNavigation
        component="nav"
        value={items.some((it) => it.key === section) ? section : null}
        onChange={(_, value) => go(value)}
        showLabels
      >
        {items.map((item) => (
          <BottomNavigationAction
            key={item.key}
            value={item.key}
            label={t(item.labelKey)}
            icon={<NavIcon item={item} active={section === item.key} />}
          />
        ))}
      </BottomNavigation>
    </Paper>
  );
};

export default BottomMenu;
