import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Box, Button, Chip, Skeleton, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import RouteIcon from '@mui/icons-material/Route';
import EventBusyIcon from '@mui/icons-material/EventBusy';
import CloudOffIcon from '@mui/icons-material/CloudOff';
import ElectricScooterIcon from '@mui/icons-material/ElectricScooter';
import dayjs from 'dayjs';
import { useTranslation } from '../common/components/LocalizationProvider';
import EmptyState from '../common/components/EmptyState';
import { useAttributePreference } from '../common/util/preferences';
import { getVehicleStatus } from '../common/util/vehicleStatus';
import DayPicker, { DATE_FORMAT } from './DayPicker';
import HistorySummary from './HistorySummary';
import { StopItem, TripItem } from './TimelineItem';
import useDayReport from './useDayReport';
import { replayLink } from '../main/vehicle/vehicleUtils';

// Viagens e paradas intercaladas, da mais recente para a mais antiga.
const buildTimeline = (trips, stops) =>
  [
    ...trips.map((item) => ({ kind: 'trip', item })),
    ...stops.map((item) => ({ kind: 'stop', item })),
  ].sort((a, b) => new Date(b.item.startTime) - new Date(a.item.startTime));

const DeviceChips = ({ devices, value, onChange }) => {
  const t = useTranslation();
  const { malveon } = useTheme();
  const positions = useSelector((state) => state.session.positions);
  return (
    <Box
      role="group"
      aria-label={t('historyChooseScooter')}
      sx={{
        display: 'flex',
        gap: 1,
        overflowX: 'auto',
        mx: -2,
        px: 2,
        pb: 0.5,
        scrollbarWidth: 'none',
        '&::-webkit-scrollbar': { display: 'none' },
      }}
    >
      {devices.map((device) => {
        const selected = String(device.id) === String(value);
        const color = malveon.status[getVehicleStatus(device, positions[device.id])];
        return (
          <Chip
            key={device.id}
            label={device.name}
            onClick={() => onChange(device.id)}
            aria-pressed={selected}
            color={selected ? 'primary' : 'default'}
            variant={selected ? 'filled' : 'outlined'}
            icon={
              <Box
                component="span"
                sx={{
                  width: 10,
                  height: 10,
                  borderRadius: '50%',
                  backgroundColor: color,
                  ml: '10px !important',
                  boxShadow: (theme) => `0 0 0 2px ${theme.palette.background.paper}`,
                }}
              />
            }
            sx={{ height: 40, fontWeight: 600, flexShrink: 0 }}
          />
        );
      })}
    </Box>
  );
};

const TimelineSkeleton = () => (
  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, pt: 1 }}>
    {[0, 1, 2].map((key) => (
      <Box key={key} sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
        <Skeleton variant="circular" width={36} height={36} />
        <Box sx={{ flex: 1 }}>
          <Skeleton width="50%" />
          <Skeleton width="80%" />
        </Box>
      </Box>
    ))}
  </Box>
);

// Aba Histórico: dia (Hoje/Ontem/calendário), resumo, linha do tempo de viagens e paradas.
// Query: ?deviceId=&date=AAAA-MM-DD.
const HistoryPage = () => {
  const t = useTranslation();
  const navigate = useNavigate();
  const { malveon } = useTheme();
  const [searchParams, setSearchParams] = useSearchParams();
  const speedUnit = useAttributePreference('speedUnit', 'kmh');

  const items = useSelector((state) => state.devices.items);
  const selectedId = useSelector((state) => state.devices.selectedId);
  const devices = useMemo(
    () => Object.values(items).sort((a, b) => a.name.localeCompare(b.name)),
    [items],
  );

  const queryDeviceId = searchParams.get('deviceId');
  const deviceId =
    (queryDeviceId && items[queryDeviceId] && queryDeviceId) ||
    (selectedId && items[selectedId] && selectedId) ||
    devices[0]?.id ||
    null;

  const queryDate = searchParams.get('date');
  const date =
    /^\d{4}-\d{2}-\d{2}$/.test(queryDate || '') && dayjs(queryDate).isValid()
      ? queryDate
      : dayjs().format(DATE_FORMAT);
  const from = dayjs(date).startOf('day').toISOString();
  const to = dayjs(date).endOf('day').toISOString();
  const isToday = date === dayjs().format(DATE_FORMAT);

  const report = useDayReport(deviceId, from, to, { refreshMs: isToday ? 5 * 60 * 1000 : 0 });
  const timeline = buildTimeline(report.trips, report.stops);

  const update = (changes) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(changes).forEach(([key, value]) => next.set(key, value));
    setSearchParams(next, { replace: true });
  };

  let content;
  if (!devices.length) {
    content = (
      <EmptyState
        icon={<ElectricScooterIcon />}
        title={t('historyNoScooterTitle')}
        description={t('historyNoScooterText')}
      />
    );
  } else if (report.error && !report.loading) {
    content = (
      <EmptyState
        icon={<CloudOffIcon />}
        title={t('historyErrorTitle')}
        description={t('historyErrorText')}
        actionLabel={t('historyRetry')}
        onAction={report.reload}
      />
    );
  } else {
    content = (
      <>
        <HistorySummary report={report} from={from} to={to} />
        {report.trips.length > 0 && (
          <Button
            variant="outlined"
            startIcon={<RouteIcon />}
            onClick={() =>
              navigate(replayLink(deviceId, from, isToday ? dayjs().toISOString() : to))
            }
            sx={{ minHeight: 48, alignSelf: 'flex-start', fontWeight: 600 }}
          >
            {t('historyWholeDay')}
          </Button>
        )}
        {report.loading && !timeline.length && <TimelineSkeleton />}
        {!report.loading && !timeline.length && (
          <EmptyState
            icon={<EventBusyIcon />}
            title={t('historyEmptyTitle')}
            description={t('historyEmptyText')}
            sx={{ minHeight: 0, py: 4 }}
          />
        )}
        {timeline.length > 0 && (
          <Box
            component="ol"
            sx={{
              listStyle: 'none',
              m: 0,
              p: 1,
              borderRadius: `${malveon.radius.card}px`,
              backgroundColor: 'background.paper',
              boxShadow: malveon.shadow.sm,
            }}
          >
            {timeline.map(({ kind, item }, index) => {
              const connectors = {
                connectorTop: index > 0,
                connectorBottom: index < timeline.length - 1,
              };
              return (
                <li key={`${kind}-${item.startTime}-${item.endTime}`}>
                  {kind === 'trip' ? (
                    <TripItem
                      trip={item}
                      speedUnit={speedUnit}
                      onClick={() => navigate(replayLink(deviceId, item.startTime, item.endTime))}
                      {...connectors}
                    />
                  ) : (
                    <StopItem stop={item} {...connectors} />
                  )}
                </li>
              );
            })}
          </Box>
        )}
      </>
    );
  }

  return (
    <Box sx={{ minHeight: '100%', backgroundColor: 'background.default' }}>
      <Box
        sx={{
          maxWidth: 640,
          mx: 'auto',
          px: 2,
          pt: 'calc(env(safe-area-inset-top, 0px) + 16px)',
          pb: 3,
          display: 'flex',
          flexDirection: 'column',
          gap: 2,
        }}
      >
        <Typography
          component="h1"
          sx={{ fontSize: malveon.typography.size.xl, fontWeight: 700, lineHeight: 1.2 }}
        >
          {t('historyTitle')}
        </Typography>
        {devices.length > 1 && (
          <DeviceChips
            devices={devices}
            value={deviceId}
            onChange={(id) => update({ deviceId: id })}
          />
        )}
        {devices.length > 0 && (
          <DayPicker value={date} onChange={(value) => update({ date: value })} />
        )}
        {content}
      </Box>
    </Box>
  );
};

export default HistoryPage;
