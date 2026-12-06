import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  Box,
  Button,
  CircularProgress,
  IconButton,
  Paper,
  Slider,
  Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import * as maplibregl from 'maplibre-gl';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import PauseIcon from '@mui/icons-material/Pause';
import Replay10Icon from '@mui/icons-material/Replay10';
import Forward10Icon from '@mui/icons-material/Forward10';
import DownloadIcon from '@mui/icons-material/Download';
import RouteIcon from '@mui/icons-material/Route';
import dayjs from 'dayjs';
import MapView, { map, useMapReady } from '../map/core/MapView';
import MapRoutePath from '../map/MapRoutePath';
import MapPositionMarkers from '../map/MapPositionMarkers';
import MapGeofence from '../map/MapGeofence';
import MapOverlay from '../map/overlay/MapOverlay';
import { toMapCoordinates } from '../map/core/mapUtil';
import BackIcon from '../common/components/BackIcon';
import EmptyState from '../common/components/EmptyState';
import { useTranslation } from '../common/components/LocalizationProvider';
import { useAttributePreference } from '../common/util/preferences';
import { useAdministrator } from '../common/util/permissions';
import { formatSpeed } from '../common/util/format';

const SPEEDS = [1, 2, 4, 8];
const STEP_MS = 400;
const SKIP = 10;

const timeRangeLabel = (from, to) => {
  const start = dayjs(from);
  const end = dayjs(to);
  const sameDay = start.isSame(end, 'day');
  const day = start.isSame(dayjs(), 'day') ? '' : `${start.format('DD/MM')} · `;
  return sameDay
    ? `${day}${start.format('HH:mm')} – ${end.format('HH:mm')}`
    : `${start.format('DD/MM HH:mm')} – ${end.format('DD/MM HH:mm')}`;
};

// Trajeto: carrega as posições de ?deviceId=&from=&to= (sem filtro técnico) e reproduz no
// mapa com um player grande no rodapé. Sem período na URL, mostra o dia de hoje.
const ReplayPage = () => {
  const t = useTranslation();
  const navigate = useNavigate();
  const theme = useTheme();
  const { malveon } = theme;
  const admin = useAdministrator();
  const mapReady = useMapReady();
  const speedUnit = useAttributePreference('speedUnit', 'kmh');
  const [searchParams] = useSearchParams();

  const items = useSelector((state) => state.devices.items);
  const selectedId = useSelector((state) => state.devices.selectedId);
  const queryDeviceId = searchParams.get('deviceId');
  const deviceId = queryDeviceId || selectedId || Object.keys(items).find(() => true) || null;
  const device = deviceId ? items[deviceId] : null;

  const [defaultRange] = useState(() => ({
    from: dayjs().startOf('day').toISOString(),
    to: dayjs().toISOString(),
  }));
  const from = searchParams.get('from') || defaultRange.from;
  const to = searchParams.get('to') || defaultRange.to;

  const [positions, setPositions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);

  const playerRef = useRef(null);
  const topRef = useRef(null);
  const [playerHeight, setPlayerHeight] = useState(180);

  useEffect(() => {
    if (!deviceId) {
      setLoading(false);
      return undefined;
    }
    const controller = new AbortController();
    setLoading(true);
    setFailed(false);
    setPlaying(false);
    setIndex(0);
    const query = new URLSearchParams({ deviceId, from, to });
    fetch(`/api/positions?${query.toString()}`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok) throw new Error(response.statusText);
        return response.json();
      })
      .then((data) => {
        setPositions(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch((error) => {
        if (error.name === 'AbortError') return;
        setPositions([]);
        setFailed(true);
        setLoading(false);
      });
    return () => controller.abort();
  }, [deviceId, from, to]);

  // Reprodução: um passo a cada STEP_MS / velocidade.
  useEffect(() => {
    if (!playing) return undefined;
    const timer = setInterval(() => {
      setIndex((value) => Math.min(value + 1, Math.max(positions.length - 1, 0)));
    }, STEP_MS / speed);
    return () => clearInterval(timer);
  }, [playing, speed, positions.length]);

  useEffect(() => {
    if (playing && index >= positions.length - 1) setPlaying(false);
  }, [playing, index, positions.length]);

  // Altura do player, para o mapa não esconder a rota atrás dele.
  useLayoutEffect(() => {
    const element = playerRef.current;
    if (!element) return undefined;
    const observer = new ResizeObserver(() => setPlayerHeight(element.offsetHeight));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Enquadra o trajeto entre a barra do topo e o player.
  const fitRoute = useCallback(() => {
    if (!positions.length) return;
    const coordinates = positions.map((it) => toMapCoordinates(it.longitude, it.latitude));
    const bounds = coordinates.reduce(
      (result, item) => result.extend(item),
      new maplibregl.LngLatBounds(coordinates[0], coordinates[0]),
    );
    const top = (topRef.current?.offsetHeight || 56) + 56;
    map.fitBounds(bounds, {
      padding: { top, bottom: playerHeight + 96, left: 48, right: 72 },
      maxZoom: 17,
      duration: 0,
    });
  }, [positions, playerHeight]);

  useEffect(() => {
    if (!mapReady) return undefined;
    // A atribuição compacta abre expandida (de novo quando o estilo termina de carregar) e
    // cobriria a rota logo acima do player: começa recolhida, o botão "i" continua acessível.
    const collapseAttribution = () =>
      document
        .querySelectorAll('.maplibregl-ctrl-attrib.maplibregl-compact-show')
        .forEach((element) => element.classList.remove('maplibregl-compact-show'));
    collapseAttribution();
    map.once('idle', collapseAttribution);
    fitRoute();
    return () => map.off('idle', collapseAttribution);
  }, [mapReady, fitRoute]);

  const current = positions[Math.min(index, positions.length - 1)];

  // Durante a reprodução, mantém o marcador visível.
  useEffect(() => {
    if (!playing || !current || !mapReady) return;
    const point = toMapCoordinates(current.longitude, current.latitude);
    if (!map.getBounds().contains(point)) {
      map.easeTo({ center: point, duration: 300 });
    }
  }, [playing, current, mapReady]);

  const markerPositions = useMemo(() => (current ? [current] : []), [current]);

  const handleBack = () => {
    if ((window.history.state?.idx ?? 0) > 0) navigate(-1);
    else navigate('/history');
  };

  const handleDownload = () => {
    const query = new URLSearchParams({ deviceId, from, to });
    window.location.assign(`/api/positions/kml?${query.toString()}`);
  };

  const togglePlay = () => {
    if (index >= positions.length - 1) setIndex(0);
    setPlaying((value) => !value);
  };

  const cycleSpeed = () => setSpeed((value) => SPEEDS[(SPEEDS.indexOf(value) + 1) % SPEEDS.length]);

  const roundButtonSx = {
    width: 48,
    height: 48,
    backgroundColor: 'background.paper',
    boxShadow: malveon.shadow.md,
    '&:hover': { backgroundColor: 'background.paper' },
  };

  const hasRoute = !loading && positions.length > 0;
  const last = positions.length - 1;

  let playerContent;
  if (loading) {
    playerContent = (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}>
        <CircularProgress />
      </Box>
    );
  } else if (!hasRoute) {
    playerContent = (
      <EmptyState
        icon={<RouteIcon />}
        title={t('historyReplayEmptyTitle')}
        description={failed ? t('historyErrorText') : t('historyReplayEmptyText')}
        actionLabel={t('historyReplayOpenHistory')}
        onAction={() => navigate(deviceId ? `/history?deviceId=${deviceId}` : '/history')}
        sx={{ minHeight: 0, py: 2 }}
      />
    );
  } else {
    playerContent = (
      <>
        <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1 }}>
          <Typography sx={{ fontSize: 28, fontWeight: 700, lineHeight: 1.1, flex: 1 }}>
            {dayjs(current.fixTime).format('HH:mm:ss')}
          </Typography>
          <Typography sx={{ fontSize: 20, fontWeight: 600 }}>
            {formatSpeed(current.speed, speedUnit)}
          </Typography>
        </Box>
        <Slider
          value={Math.min(index, last)}
          min={0}
          max={Math.max(last, 0)}
          step={1}
          disabled={last < 1}
          onChange={(_, value) => {
            setPlaying(false);
            setIndex(value);
          }}
          slotProps={{ input: { 'aria-label': t('historyReplayPosition') } }}
          sx={{ mt: 0.5, height: 6, '& .MuiSlider-thumb': { width: 22, height: 22 } }}
        />
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 2 }}>
          <Button
            onClick={cycleSpeed}
            aria-label={`${t('historyReplaySpeed')}: ${speed}×`}
            sx={{ minWidth: 56, minHeight: 44, fontWeight: 700 }}
          >
            {`${speed}×`}
          </Button>
          <IconButton
            onClick={() => setIndex((value) => Math.max(0, value - SKIP))}
            disabled={index <= 0}
            sx={{ width: 48, height: 48 }}
          >
            <Replay10Icon />
          </IconButton>
          <IconButton
            onClick={togglePlay}
            disabled={last < 1}
            aria-label={playing ? t('historyReplayPause') : t('historyReplayPlay')}
            sx={{
              width: 64,
              height: 64,
              color: 'primary.contrastText',
              backgroundColor: 'primary.main',
              boxShadow: malveon.shadow.md,
              '&:hover': { backgroundColor: 'primary.dark' },
            }}
          >
            {playing ? (
              <PauseIcon sx={{ fontSize: 36 }} />
            ) : (
              <PlayArrowIcon sx={{ fontSize: 36 }} />
            )}
          </IconButton>
          <IconButton
            onClick={() => setIndex((value) => Math.min(last, value + SKIP))}
            disabled={index >= last}
            sx={{ width: 48, height: 48 }}
          >
            <Forward10Icon />
          </IconButton>
          <Box sx={{ minWidth: 56 }} />
        </Box>
      </>
    );
  }

  return (
    <Box
      sx={{
        position: 'relative',
        height: '100%',
        overflow: 'hidden',
        backgroundColor: 'background.default',
        '& .maplibregl-ctrl-bottom-right, & .maplibregl-ctrl-bottom-left': {
          bottom: `${playerHeight + 16}px`,
        },
        '& .maplibregl-ctrl-top-right': { top: 'env(safe-area-inset-top, 0px)' },
      }}
    >
      <MapView>
        <MapOverlay />
        <MapGeofence />
        <MapRoutePath positions={positions} />
        {markerPositions.length > 0 && <MapPositionMarkers positions={markerPositions} />}
      </MapView>

      <Box
        ref={topRef}
        sx={{
          position: 'absolute',
          zIndex: 2,
          top: 'calc(env(safe-area-inset-top, 0px) + 12px)',
          left: 12,
          maxWidth: 'calc(100% - 76px)',
          display: 'flex',
          alignItems: 'center',
          gap: 1,
        }}
      >
        <IconButton onClick={handleBack} aria-label={t('historyReplayBack')} sx={roundButtonSx}>
          <BackIcon />
        </IconButton>
        <Paper
          elevation={0}
          sx={{
            minWidth: 0,
            px: 2,
            py: 0.75,
            borderRadius: `${malveon.radius.card}px`,
            boxShadow: malveon.shadow.md,
            backgroundImage: 'none',
          }}
        >
          {/* Sem reticências: o nome pode quebrar linha; o período vai na linha de baixo. */}
          <Typography
            component="h1"
            sx={{ fontWeight: 700, lineHeight: 1.25, overflowWrap: 'anywhere' }}
          >
            {device ? device.name : t('historyReplayTitle')}
          </Typography>
          <Typography variant="caption" color="text.secondary" component="div">
            {device
              ? `${t('historyReplayTitle')} · ${timeRangeLabel(from, to)}`
              : timeRangeLabel(from, to)}
          </Typography>
        </Paper>
        {admin && hasRoute && (
          <IconButton
            onClick={handleDownload}
            aria-label={t('historyReplayDownload')}
            sx={roundButtonSx}
          >
            <DownloadIcon />
          </IconButton>
        )}
      </Box>

      <Paper
        ref={playerRef}
        elevation={0}
        sx={{
          position: 'absolute',
          zIndex: 2,
          left: 12,
          right: 12,
          bottom: 12,
          mx: 'auto',
          maxWidth: 560,
          p: 2,
          pb: 1,
          borderRadius: `${malveon.radius.card}px`,
          boxShadow: malveon.shadow.lg,
          backgroundImage: 'none',
        }}
      >
        {playerContent}
      </Paper>
    </Box>
  );
};

export default ReplayPage;
