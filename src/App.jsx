import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useMediaQuery, useTheme } from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import BottomMenu from './common/components/BottomMenu';
import NavRail from './common/components/NavRail';
import { sectionFromPath } from './common/components/useAppNavigation';
import SocketController from './SocketController';
import CachingController from './CachingController';
import { useCatch, useAsyncTask } from './reactHelper';
import { sessionActions } from './store';
import UpdateController from './UpdateController';
import InstallPrompt from './common/components/InstallPrompt';
import MotionController from './main/MotionController';
import TermsDialog from './common/components/TermsDialog';
import Loader from './common/components/Loader';
import fetchOrThrow from './common/util/fetchOrThrow';

const AUTH_PATHS = /^\/(login|register|reset-password|change-server)(\/|$)/;

const useStyles = makeStyles()(() => ({
  shell: {
    flex: 1,
    minHeight: 0,
    display: 'flex',
    flexDirection: 'column',
  },
  shellDesktop: {
    flexDirection: 'row',
  },
  page: {
    flexGrow: 1,
    minWidth: 0,
    minHeight: 0,
    overflow: 'auto',
  },
  // No desktop a página vira o "containing block" dos elementos position: fixed das telas
  // (sidebar do mapa, cards, FABs), que assim ficam à direita do trilho sem mudar nada nelas.
  pageDesktop: {
    position: 'relative',
    transform: 'translateZ(0)',
  },
  menu: {
    zIndex: 4,
    '@media print': {
      display: 'none',
    },
  },
}));

const AppShell = () => {
  const { classes, cx } = useStyles();
  const theme = useTheme();
  const location = useLocation();
  const desktop = useMediaQuery(theme.breakpoints.up('md'));
  const userId = useSelector((state) => state.session.user.id);
  const adminArea = sectionFromPath(location.pathname, userId) === 'admin';

  return (
    <div className={cx(classes.shell, desktop && classes.shellDesktop)}>
      {desktop && <NavRail />}
      <div className={cx(classes.page, desktop && classes.pageDesktop)}>
        <Outlet />
      </div>
      {!desktop && !adminArea && (
        <div className={classes.menu}>
          <BottomMenu />
        </div>
      )}
    </div>
  );
};

const App = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const newServer = useSelector((state) => state.session.server.newServer);
  const termsUrl = useSelector((state) => state.session.server.attributes.termsUrl);
  const user = useSelector((state) => state.session.user);

  const acceptTerms = useCatch(async () => {
    const response = await fetchOrThrow(`/api/users/${user.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...user, attributes: { ...user.attributes, termsAccepted: true } }),
    });
    dispatch(sessionActions.updateUser(await response.json()));
  });

  useAsyncTask(
    async ({ signal }) => {
      if (!user) {
        const response = await fetch('/api/session', { signal });
        if (response.ok) {
          dispatch(sessionActions.updateUser(await response.json()));
        } else {
          // Ao "Sair", o App ainda está montado quando a URL já é /login: não gravar isso como
          // destino do próximo login (achado 16).
          if (!AUTH_PATHS.test(window.location.pathname)) {
            window.sessionStorage.setItem(
              'postLogin',
              window.location.pathname + window.location.search,
            );
          }
          navigate(newServer ? '/register' : '/login', { replace: true });
        }
      }
      return null;
    },
    [user, dispatch, navigate, newServer],
  );

  if (user == null) {
    return <Loader />;
  }
  if (termsUrl && !user.attributes.termsAccepted) {
    return <TermsDialog open onCancel={() => navigate('/login')} onAccept={() => acceptTerms()} />;
  }
  return (
    <>
      <SocketController />
      <CachingController />
      <UpdateController />
      <InstallPrompt />
      <MotionController />
      <AppShell />
    </>
  );
};

export default App;
