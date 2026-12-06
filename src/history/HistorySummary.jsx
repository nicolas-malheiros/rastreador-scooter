import { Box, Skeleton, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import dayjs from 'dayjs';
import { useTranslation } from '../common/components/LocalizationProvider';
import { formatDistance, formatDuration } from '../common/util/format';
import MotionBar from '../main/components/MotionBar';
import { totalDistance, totalMovingTime } from './useDayReport';

// Segmentos movendo/parado de 00:00 até agora (hoje) ou 24:00 (dias passados).
export const buildDaySegments = (trips, from, to) => {
  const start = dayjs(from).valueOf();
  const end = Math.min(dayjs(to).valueOf(), Date.now());
  if (end <= start) return [];
  const segments = [];
  let cursor = start;
  [...trips]
    .sort((a, b) => new Date(a.startTime) - new Date(b.startTime))
    .forEach((trip) => {
      const tripStart = Math.max(start, Math.min(end, new Date(trip.startTime).getTime()));
      const tripEnd = Math.max(start, Math.min(end, new Date(trip.endTime).getTime()));
      if (tripStart > cursor) segments.push({ type: 'stopped', value: tripStart - cursor });
      if (tripEnd > Math.max(cursor, tripStart)) {
        segments.push({ type: 'moving', value: tripEnd - Math.max(cursor, tripStart) });
      }
      cursor = Math.max(cursor, tripEnd);
    });
  if (end > cursor) segments.push({ type: 'stopped', value: end - cursor });
  return segments;
};

const Tile = ({ label, value, loading }) => (
  <Box sx={{ minWidth: 0 }}>
    <Typography variant="caption" color="text.secondary" component="div" sx={{ lineHeight: 1.3 }}>
      {label}
    </Typography>
    {loading ? (
      <Skeleton width="80%" height={32} />
    ) : (
      <Typography sx={{ fontSize: 20, fontWeight: 700, lineHeight: 1.3, textWrap: 'balance' }}>
        {value}
      </Typography>
    )}
  </Box>
);

const HistorySummary = ({ report, from, to }) => {
  const t = useTranslation();
  const { malveon } = useTheme();
  const { loading, summary, trips } = report;
  const isToday = dayjs(from).isSame(dayjs(), 'day');

  return (
    <Box
      sx={{
        p: 2,
        borderRadius: `${malveon.radius.card}px`,
        backgroundColor: 'background.paper',
        boxShadow: malveon.shadow.sm,
        display: 'flex',
        flexDirection: 'column',
        gap: 1.5,
      }}
    >
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.4fr) minmax(0, 0.7fr)',
          gap: 1.5,
        }}
      >
        <Tile
          label={t('historyDistance')}
          value={formatDistance(totalDistance(summary, trips))}
          loading={loading}
        />
        <Tile
          label={t('historyMovingTime')}
          value={trips.length ? formatDuration(totalMovingTime(trips)) : '0 min'}
          loading={loading}
        />
        <Tile label={t('historyTrips')} value={String(trips.length)} loading={loading} />
      </Box>
      <Box>
        {loading ? (
          <Skeleton height={8} />
        ) : (
          <MotionBar segments={buildDaySegments(trips, from, to)} label={t('historyDayBar')} />
        )}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 0.5 }}>
          <Typography variant="caption" color="text.secondary">
            00:00
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {isToday ? dayjs().format('HH:mm') : '24:00'}
          </Typography>
        </Box>
      </Box>
    </Box>
  );
};

export default HistorySummary;
