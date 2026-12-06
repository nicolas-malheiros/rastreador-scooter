import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Box, Paper, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useDispatch, useSelector } from 'react-redux';
import DeviceList from './DeviceList';
import VehicleSheet from './VehicleSheet';
import { devicesActions } from '../store';
import useFilter from './useFilter';
import MainToolbar from './MainToolbar';
import SubscriptionBanner from '../admin/SubscriptionBanner';
import { useTranslation } from '../common/components/LocalizationProvider';
import AvatarRow from './home/AvatarRow';
import HomeEmptyState from './home/HomeEmptyState';
import useElementHeight from './home/useElementHeight';
import useNow from './home/useNow';

const MainMap = lazy(() => import('./MainMap'));

// Coluna esquerda do desktop (painel da scooter ou lista).
const PANEL_WIDTH = 380;
const PANEL_MARGIN = 12;
// No desktop o MainPage já começa à direita do NavRail (a página do App é o containing block),
// então o recuo do mapa é só a coluna: o trilho não cobre o mapa.
const DESKTOP_PADDING_LEFT = PANEL_WIDTH + PANEL_MARGIN * 2;
// Busca só aparece a partir de tantas scooters.
const SEARCH_MIN_DEVICES = 4;
// Sheet acima desta fração da tela: os botões do mapa somem (ficariam no meio do conteúdo).
const CONTROLS_MAX_SHEET_RATIO = 0.55;

// O aviso de assinatura não ocupa espaço quando não há nada a avisar.
const bannerSlotSx = { pointerEvents: 'auto', '&:empty': { display: 'none' } };

const MainPage = () => {
  const dispatch = useDispatch();
  const theme = useTheme();
  const t = useTranslation();
  const { malveon } = theme;

  const desktop = useMediaQuery(theme.breakpoints.up('md'));

  const devices = useSelector((state) => state.devices.items);
  const devicesLoaded = useSelector((state) => state.devices.loaded);
  const selectedId = useSelector((state) => state.devices.selectedId);
  const positions = useSelector((state) => state.session.positions);
  const now = useNow();

  const [keyword, setKeyword] = useState('');
  const { filteredDevices, filteredPositions } = useFilter(keyword, positions);

  const deviceList = Object.values(devices);
  const deviceCount = deviceList.length;
  const empty = devicesLoaded && deviceCount === 0;
  const showSearch = deviceCount >= SEARCH_MIN_DEVICES;

  // Uma scooter só: já vem selecionada (uma vez; se o usuário fechar, não reabre sozinho).
  const autoSelectedRef = useRef(false);
  const singleDeviceId = deviceCount === 1 ? deviceList[0].id : null;
  useEffect(() => {
    if (devicesLoaded && singleDeviceId && !selectedId && !autoSelectedRef.current) {
      autoSelectedRef.current = true;
      dispatch(devicesActions.selectId(singleDeviceId));
    }
  }, [devicesLoaded, singleDeviceId, selectedId, dispatch]);

  const onSelect = useCallback((id) => dispatch(devicesActions.selectId(id)), [dispatch]);
  const onClose = useCallback(() => dispatch(devicesActions.selectId(null)), [dispatch]);

  // Altura visível do sheet (contrato 3.8), acima da barra de abas: vira o padding do mapa.
  const [sheetReportedHeight, setSheetReportedHeight] = useState(0);
  const sheetHeight = desktop || !selectedId ? 0 : sheetReportedHeight;

  // Topo do mapa: busca (4+), fileira de avatares (2+) e, no celular, o aviso de assinatura.
  // No desktop fica à direita da coluna, sem cobrir o painel. Medido para o padding do mapa.
  const showDesktopTopBar = desktop && (showSearch || deviceCount >= 2);
  const topBarRef = useRef(null);
  const topBarHeight = useElementHeight(topBarRef, { enabled: !desktop || showDesktopTopBar });

  const padding = useMemo(
    () =>
      desktop
        ? { top: topBarHeight, right: 0, bottom: 0, left: DESKTOP_PADDING_LEFT }
        : { top: topBarHeight, right: 0, bottom: sheetHeight, left: 0 },
    [desktop, topBarHeight, sheetHeight],
  );

  const hideControls = !desktop && sheetHeight > window.innerHeight * CONTROLS_MAX_SHEET_RATIO;

  const search = showSearch && <MainToolbar keyword={keyword} setKeyword={setKeyword} />;
  const avatarRow = deviceCount >= 2 && (
    <AvatarRow devices={filteredDevices} selectedId={selectedId} now={now} onSelect={onSelect} />
  );

  return (
    <Box sx={{ position: 'relative', height: '100%', overflow: 'hidden' }}>
      <Box sx={{ position: 'absolute', inset: 0 }}>
        <Suspense fallback={null}>
          <MainMap
            positions={filteredPositions}
            padding={padding}
            hidden={empty}
            hideControls={hideControls}
          />
        </Suspense>
      </Box>

      {!desktop && (
        <Box
          ref={topBarRef}
          sx={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            zIndex: 6,
            display: 'flex',
            flexDirection: 'column',
            gap: 1,
            px: 1.5,
            pt: 'calc(env(safe-area-inset-top, 0px) + 8px)',
            pb: 1,
            pointerEvents: 'none',
          }}
        >
          {search}
          {avatarRow}
          <Box sx={bannerSlotSx}>
            <SubscriptionBanner />
          </Box>
        </Box>
      )}

      {showDesktopTopBar && (
        <Box
          ref={topBarRef}
          sx={{
            position: 'absolute',
            top: 0,
            left: DESKTOP_PADDING_LEFT - PANEL_MARGIN,
            right: 0,
            zIndex: 6,
            display: 'flex',
            flexDirection: 'column',
            gap: 1,
            p: `${PANEL_MARGIN}px`,
            pointerEvents: 'none',
          }}
        >
          {search && <Box sx={{ maxWidth: 360 }}>{search}</Box>}
          {avatarRow}
        </Box>
      )}

      {desktop && (
        <Box
          sx={{
            position: 'absolute',
            top: PANEL_MARGIN,
            left: PANEL_MARGIN,
            bottom: PANEL_MARGIN,
            width: PANEL_WIDTH,
            zIndex: 6,
            display: 'flex',
            flexDirection: 'column',
            gap: 1.5,
          }}
        >
          <Box sx={bannerSlotSx}>
            <SubscriptionBanner />
          </Box>
          <Box sx={{ flex: 1, minHeight: 0 }}>
            {selectedId ? (
              <VehicleSheet deviceId={selectedId} variant="panel" onClose={onClose} />
            ) : (
              <Paper
                elevation={0}
                sx={{
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  overflow: 'hidden',
                  borderRadius: `${malveon.radius.card}px`,
                  boxShadow: malveon.shadow.lg,
                  backgroundImage: 'none',
                }}
              >
                <Box
                  sx={{
                    px: 2.5,
                    pt: 2.5,
                    pb: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 1.5,
                  }}
                >
                  <Typography
                    component="h1"
                    sx={{
                      fontSize: malveon.typography.size.lg,
                      fontWeight: malveon.typography.weight.bold,
                    }}
                  >
                    {t('homeMyScooters')}
                  </Typography>
                </Box>
                <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
                  <DeviceList devices={filteredDevices} />
                </Box>
              </Paper>
            )}
          </Box>
        </Box>
      )}

      {!desktop && (
        <VehicleSheet
          deviceId={selectedId}
          variant="sheet"
          onClose={onClose}
          onHeightChange={setSheetReportedHeight}
        />
      )}

      {empty && (
        <Box
          sx={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            right: 0,
            left: desktop ? DESKTOP_PADDING_LEFT : 0,
            zIndex: 5,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <HomeEmptyState />
        </Box>
      )}
    </Box>
  );
};

export default MainPage;
