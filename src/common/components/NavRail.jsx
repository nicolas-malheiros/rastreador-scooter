import { Box, ButtonBase, Divider, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { useTranslation } from './LocalizationProvider';
import useAppNavigation from './useAppNavigation';
import MalveonMark from './MalveonMark';
import { NavIcon } from './BottomMenu';

const RailButton = ({ item, active, label, onClick }) => {
  const { palette, malveon } = useTheme();
  return (
    <ButtonBase
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      aria-label={label}
      sx={{
        width: '100%',
        flexDirection: 'column',
        gap: 0.5,
        py: 1,
        borderRadius: `${malveon.radius.control}px`,
        color: active ? 'primary.main' : 'text.secondary',
        '&:hover .rail-pill': {
          backgroundColor: active ? alpha(palette.primary.main, 0.2) : palette.action.hover,
        },
        '&.Mui-focusVisible .rail-pill': {
          outline: `2px solid ${palette.primary.main}`,
        },
      }}
    >
      <Box
        className="rail-pill"
        sx={{
          width: 56,
          height: 32,
          borderRadius: `${malveon.radius.pill}px`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: active ? alpha(palette.primary.main, 0.14) : 'transparent',
          transition: 'background-color 150ms ease',
        }}
      >
        <NavIcon item={item} active={active} />
      </Box>
      <Typography
        component="span"
        sx={{ fontSize: '0.75rem', fontWeight: active ? 600 : 500, lineHeight: 1.2 }}
      >
        {label}
      </Typography>
    </ButtonBase>
  );
};

// Trilho lateral do desktop (72px): mesmo conteúdo da barra inferior + escudo "Admin"
// só para administrador/gerente.
const NavRail = () => {
  const t = useTranslation();
  const { malveon } = useTheme();
  const { items, adminItem, section, go } = useAppNavigation();

  return (
    <Box
      component="nav"
      sx={{
        width: malveon.spacing.navRailWidth,
        flexShrink: 0,
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 0.5,
        px: 1,
        py: 1.5,
        backgroundColor: 'background.paper',
        borderRight: 1,
        borderColor: 'divider',
        zIndex: 5,
        '@media print': { display: 'none' },
      }}
    >
      <ButtonBase
        onClick={() => go('map')}
        aria-label="Malveon"
        sx={{
          borderRadius: `${malveon.radius.control}px`,
          mb: 2,
          minWidth: malveon.spacing.touchTarget,
          minHeight: malveon.spacing.touchTarget,
        }}
      >
        <MalveonMark size={40} />
      </ButtonBase>
      {items.map((item) => (
        <RailButton
          key={item.key}
          item={item}
          active={section === item.key}
          label={t(item.labelKey)}
          onClick={() => go(item.key)}
        />
      ))}
      {adminItem && (
        <>
          <Box sx={{ flexGrow: 1 }} />
          <Divider flexItem sx={{ my: 1 }} />
          <RailButton
            item={adminItem}
            active={section === 'admin'}
            label={t(adminItem.labelKey)}
            onClick={() => go('admin')}
          />
        </>
      )}
    </Box>
  );
};

export default NavRail;
