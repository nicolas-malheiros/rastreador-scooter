import { useState } from 'react';
import {
  AppBar,
  Box,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import DashboardIcon from '@mui/icons-material/SpaceDashboardOutlined';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from './LocalizationProvider';
import BackIcon from './BackIcon';

const DRAWER_WIDTH = 280;

// Casca do Modo administrador: menu lateral (fixo no desktop, gaveta no celular), título de uma
// linha e conteúdo que nunca rola a página na horizontal (tabelas rolam dentro do próprio bloco).
const PageTitle = ({ breadcrumbs }) => {
  const t = useTranslation();
  const title = t(breadcrumbs[breadcrumbs.length - 1]);
  return (
    <Typography component="h1" variant="h6" noWrap sx={{ fontWeight: 600, minWidth: 0 }}>
      {title}
    </Typography>
  );
};

const DrawerHeader = ({ onNavigate }) => {
  const t = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { malveon } = useTheme();

  return (
    <>
      <Toolbar sx={{ px: 2 }} disableGutters>
        <Typography noWrap sx={{ fontWeight: malveon.typography.weight.bold }}>
          {t('admTitle')}
        </Typography>
      </Toolbar>
      <Divider />
      <List disablePadding sx={{ py: 1 }}>
        <ListItemButton
          onClick={() => {
            onNavigate?.();
            navigate('/');
          }}
        >
          <ListItemIcon>
            <BackIcon />
          </ListItemIcon>
          <ListItemText primary={t('admBackToApp')} />
        </ListItemButton>
        <ListItemButton
          component={Link}
          to="/admin"
          selected={location.pathname === '/admin'}
          onClick={onNavigate}
        >
          <ListItemIcon>
            <DashboardIcon />
          </ListItemIcon>
          <ListItemText primary={t('admHome')} />
        </ListItemButton>
      </List>
      <Divider />
    </>
  );
};

const PageLayout = ({ menu, breadcrumbs, children }) => {
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up('md'));
  const t = useTranslation();

  const [searchParams] = useSearchParams();
  const [openDrawer, setOpenDrawer] = useState(!desktop && searchParams.has('menu'));

  const drawerContent = (
    <Box
      sx={{ display: 'flex', flexDirection: 'column', minHeight: '100%' }}
      onClick={(event) => {
        // fecha a gaveta do celular ao escolher um item do menu
        if (!desktop && event.target.closest('a')) setOpenDrawer(false);
      }}
    >
      <DrawerHeader onNavigate={() => setOpenDrawer(false)} />
      <Box sx={{ '& .MuiListItemText-primary': { whiteSpace: 'normal' } }}>{menu}</Box>
    </Box>
  );

  return (
    <Box
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: desktop ? 'row' : 'column',
        minWidth: 0,
      }}
    >
      {desktop ? (
        <Drawer
          variant="permanent"
          sx={{ width: DRAWER_WIDTH, flexShrink: 0, '@media print': { display: 'none' } }}
          slotProps={{
            paper: { sx: { width: DRAWER_WIDTH, position: 'relative', overflowX: 'hidden' } },
          }}
        >
          {drawerContent}
        </Drawer>
      ) : (
        <Drawer
          variant="temporary"
          anchor={theme.direction === 'rtl' ? 'right' : 'left'}
          open={openDrawer}
          onClose={() => setOpenDrawer(false)}
          slotProps={{
            paper: { sx: { width: `min(${DRAWER_WIDTH + 40}px, 86vw)`, overflowX: 'hidden' } },
          }}
        >
          {drawerContent}
        </Drawer>
      )}
      <Box
        sx={{
          flexGrow: 1,
          minWidth: 0,
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <AppBar
          position="static"
          color="inherit"
          elevation={0}
          sx={{
            borderBottom: `1px solid ${theme.malveon.surface.border}`,
            '@media print': { display: 'none' },
          }}
        >
          <Toolbar sx={{ gap: 1, minWidth: 0 }}>
            {!desktop && (
              <IconButton
                edge="start"
                aria-label={t('admOpenMenu')}
                onClick={() => setOpenDrawer(true)}
              >
                <MenuIcon />
              </IconButton>
            )}
            <PageTitle breadcrumbs={breadcrumbs} />
          </Toolbar>
        </AppBar>
        <Box
          sx={{
            flexGrow: 1,
            minWidth: 0,
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'stretch',
            overflow: 'auto',
          }}
        >
          {children}
        </Box>
      </Box>
    </Box>
  );
};

export default PageLayout;
