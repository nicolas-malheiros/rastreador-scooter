import { Box, Skeleton, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useTranslation } from '../../common/components/LocalizationProvider';
import { formatDistance, formatDuration } from '../../common/util/format';
import { totalDistance, totalMovingTime } from '../../history/useDayReport';

const SummaryValue = ({ label, value }) => (
  <Box sx={{ minWidth: 0 }}>
    <Typography variant="caption" color="text.secondary" component="div" sx={{ lineHeight: 1.3 }}>
      {label}
    </Typography>
    <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.3, textWrap: 'balance' }}>
      {value}
    </Typography>
  </Box>
);

// Resumo de hoje (km, tempo em movimento, viagens) a partir de useDayReport.
const TodaySummary = ({ report }) => {
  const t = useTranslation();
  const { malveon } = useTheme();

  if (!report.loading && report.error) return null;

  const values = [
    {
      key: 'distance',
      label: t('sheetTodayDistance'),
      value: formatDistance(totalDistance(report.summary, report.trips)),
    },
    {
      key: 'moving',
      label: t('sheetTodayMoving'),
      value: report.trips.length ? formatDuration(totalMovingTime(report.trips)) : '0 min',
    },
    { key: 'trips', label: t('sheetTodayTrips'), value: String(report.trips.length) },
  ];

  return (
    <Box
      sx={{
        p: 1.5,
        borderRadius: `${malveon.radius.card}px`,
        border: `1px solid ${malveon.surface.border}`,
      }}
    >
      <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>
        {t('sheetToday')}
      </Typography>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.4fr) minmax(0, 0.7fr)',
          gap: 1.5,
        }}
      >
        {report.loading
          ? values.map(({ key }) => (
              <Box key={key}>
                <Skeleton width="70%" />
                <Skeleton width="90%" height={28} />
              </Box>
            ))
          : values.map(({ key, ...value }) => <SummaryValue key={key} {...value} />)}
      </Box>
    </Box>
  );
};

export default TodaySummary;
