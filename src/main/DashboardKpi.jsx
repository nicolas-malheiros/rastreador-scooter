import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { Box, Card, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useTranslation } from '../common/components/LocalizationProvider';

const DashboardKpi = () => {
  const theme = useTheme();
  const t = useTranslation();

  const devices = useSelector((state) => state.devices.items);
  const positions = useSelector((state) => state.session.positions);

  const { total, online, offline, moving } = useMemo(() => {
    const counts = { total: 0, online: 0, offline: 0, moving: 0 };
    Object.values(devices).forEach((device) => {
      counts.total += 1;
      if (device.status === 'online') {
        counts.online += 1;
        if (positions[device.id]?.speed > 0) {
          counts.moving += 1;
        }
      } else {
        counts.offline += 1;
      }
    });
    return counts;
  }, [devices, positions]);

  return (
    <Box
      sx={{
        position: 'absolute',
        top: 20,
        // leave room for the map controls (zoom, style switcher) on the right edge
        right: 60,
        zIndex: 1000,
        display: { xs: 'none', md: 'flex' },
        gap: 1.5,
        flexWrap: 'nowrap',
        pointerEvents: 'none',
      }}
    >
      {[
        {
          key: 'total',
          label: t('dashboardKpiTotal'),
          value: total,
          color: theme.palette.mode === 'dark' ? '#ffffff' : '#111827',
        },
        { key: 'online', label: t('dashboardKpiOnline'), value: online, color: '#10b981' },
        { key: 'offline', label: t('dashboardKpiOffline'), value: offline, color: '#ef4444' },
        { key: 'moving', label: t('dashboardKpiMoving'), value: moving, color: '#3b82f6' },
      ].map((kpi) => (
        <Card
          key={kpi.key}
          sx={{
            backgroundColor:
              theme.palette.mode === 'dark' ? 'rgba(20, 23, 28, 0.85)' : 'rgba(255, 255, 255, 0.9)',
            backdropFilter: 'blur(10px)',
            border:
              theme.palette.mode === 'dark'
                ? '1px solid rgba(255,255,255,0.05)'
                : '1px solid rgba(0,0,0,0.05)',
            borderRadius: 2,
            minWidth: { xs: 80, sm: 100 },
            p: 1.5,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow:
              theme.palette.mode === 'dark'
                ? '0 4px 6px rgba(0,0,0,0.3)'
                : '0 4px 6px rgba(0,0,0,0.1)',
            pointerEvents: 'auto',
          }}
        >
          <Typography
            variant="caption"
            sx={{
              color: theme.palette.mode === 'dark' ? '#9ca3af' : '#4b5563',
              fontWeight: '700',
              mb: 0.5,
              fontSize: '0.65rem',
              letterSpacing: '0.5px',
              textTransform: 'uppercase',
            }}
          >
            {kpi.label}
          </Typography>
          <Typography
            variant="h5"
            sx={{
              color: kpi.color,
              fontWeight: '900',
              lineHeight: 1,
            }}
          >
            {kpi.value}
          </Typography>
        </Card>
      ))}
    </Box>
  );
};

export default DashboardKpi;
