import { useEffect, useState } from 'react';
import { Box, Skeleton, Typography } from '@mui/material';
import { useTranslation } from '../../common/components/LocalizationProvider';
import { useAttributePreference } from '../../common/util/preferences';
import { distanceFromMeters, distanceUnitString } from '../../common/util/converter';
import { formatNumericHours } from '../../common/util/formatter';
import { startOfToday } from './vehicleUtils';

const fetchReport = async (path, query, signal) => {
  const response = await fetch(`/api/reports/${path}?${query}`, {
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!response.ok) throw new Error(response.statusText);
  return response.json();
};

const SummaryValue = ({ label, value }) => (
  <Box sx={{ minWidth: 0 }}>
    <Typography variant="caption" color="text.secondary" noWrap component="div">
      {label}
    </Typography>
    <Typography variant="subtitle1" noWrap sx={{ fontWeight: 800 }}>
      {value}
    </Typography>
  </Box>
);

// Distância e tempo em movimento de hoje. Falha em silêncio: sem dados, o bloco some.
const TodaySummary = ({ deviceId }) => {
  const t = useTranslation();
  const distanceUnit = useAttributePreference('distanceUnit', 'km');

  const [data, setData] = useState({ loading: true });

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setData({ loading: true });
    const query = new URLSearchParams({
      deviceId,
      from: startOfToday(),
      to: new Date().toISOString(),
    }).toString();

    Promise.allSettled([
      fetchReport('summary', query, signal),
      fetchReport('trips', query, signal),
    ]).then(([summaryResult, tripsResult]) => {
      if (signal.aborted) return;
      const summary =
        summaryResult.status === 'fulfilled' && Array.isArray(summaryResult.value)
          ? summaryResult.value.find((it) => it.deviceId === deviceId) || summaryResult.value[0]
          : null;
      const trips =
        tripsResult.status === 'fulfilled' && Array.isArray(tripsResult.value)
          ? tripsResult.value
          : null;
      setData({
        loading: false,
        distance: summary?.distance ?? null,
        movingTime: trips ? trips.reduce((sum, trip) => sum + (trip.duration || 0), 0) : null,
        engineHours: summary?.engineHours || null,
      });
    });
    return () => controller.abort();
  }, [deviceId]);

  const values = [];
  if (!data.loading) {
    if (data.distance !== null && data.distance !== undefined) {
      values.push({
        key: 'distance',
        label: t('vehicleDistance'),
        value: `${distanceFromMeters(data.distance, distanceUnit).toFixed(1)} ${distanceUnitString(distanceUnit, t)}`,
      });
    }
    if (data.movingTime !== null && data.movingTime !== undefined) {
      values.push({
        key: 'moving',
        label: t('vehicleMovingTime'),
        value: formatNumericHours(data.movingTime, t),
      });
    } else if (data.engineHours) {
      values.push({
        key: 'engine',
        label: t('vehicleEngineTime'),
        value: formatNumericHours(data.engineHours, t),
      });
    }
  }

  if (!data.loading && !values.length) return null;

  return (
    <Box
      sx={(theme) => ({
        mt: 2,
        p: 1.5,
        borderRadius: '16px',
        border: `1px solid ${theme.palette.divider}`,
      })}
    >
      <Typography
        variant="caption"
        sx={{ fontWeight: 700, letterSpacing: '0.5px', color: 'primary.main' }}
      >
        {t('vehicleToday').toUpperCase()}
      </Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1.5 }}>
        {data.loading ? (
          <>
            <Box>
              <Skeleton width="60%" />
              <Skeleton width="80%" height={28} />
            </Box>
            <Box>
              <Skeleton width="60%" />
              <Skeleton width="80%" height={28} />
            </Box>
          </>
        ) : (
          values.map(({ key, ...value }) => <SummaryValue key={key} {...value} />)
        )}
      </Box>
    </Box>
  );
};

export default TodaySummary;
