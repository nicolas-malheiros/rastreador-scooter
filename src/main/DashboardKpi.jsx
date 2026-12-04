import React from 'react';
import { useSelector } from 'react-redux';
import { Box, Card, Typography, useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';

const DashboardKpi = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  const devicesArray = useSelector((state) => Object.values(state.devices?.items || {}));
  const positions = useSelector((state) => state.session?.positions || {});

  const total = devicesArray.length;
  let online = 0;
  let offline = 0;
  let moving = 0;

  devicesArray.forEach((device) => {
    // Traccar maintains status in device.status ('online', 'offline', 'unknown')
    const status = device.status || 'offline';

    if (status === 'online') {
      online += 1;

      // Calculate moving: if it's online and its last position speed is > 0
      const pos = positions[device.id];
      if (pos && pos.speed > 0) {
        moving += 1;
      }
    } else {
      offline += 1;
    }
  });

  return (
    <Box
      sx={{
        position: 'absolute',
        top: isMobile ? 80 : 20,
        right: 20,
        zIndex: 1000,
        display: { xs: 'none', md: 'flex' },
        gap: 1.5,
        flexWrap: 'nowrap',
        pointerEvents: 'none',
      }}
    >
      {[
        {
          label: 'TOTAL',
          value: total,
          color: theme.palette.mode === 'dark' ? '#ffffff' : '#111827',
        },
        { label: 'ONLINE', value: online, color: '#10b981' },
        { label: 'OFFLINE', value: offline, color: '#ef4444' },
        { label: 'EM MOVIMENTO', value: moving, color: '#3b82f6' },
      ].map((kpi) => (
        <Card
          key={kpi.label}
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
