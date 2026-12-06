import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { useTheme } from '@mui/material/styles';
import { useTranslation } from '../../common/components/LocalizationProvider';
import { getVehicleStatus } from '../../common/util/vehicleStatus';
import KpiGrid from './KpiGrid';

// Os KPIs de frota que ficavam sobre o mapa (DashboardKpi), agora no Modo administrador e com a
// mesma regra de status do mapa e do sheet (vehicleStatus.js).
const FleetKpis = ({ sx }) => {
  const { malveon } = useTheme();
  const t = useTranslation();

  const devices = useSelector((state) => state.devices.items);
  const positions = useSelector((state) => state.session.positions);

  const counts = useMemo(() => {
    const now = Date.now();
    const result = { total: 0, moving: 0, stopped: 0, offline: 0, nodata: 0 };
    Object.values(devices).forEach((device) => {
      result.total += 1;
      result[getVehicleStatus(device, positions[device.id], now)] += 1;
    });
    return result;
  }, [devices, positions]);

  return (
    <KpiGrid
      sx={sx}
      items={[
        { key: 'total', label: t('admKpiTotal'), value: counts.total },
        {
          key: 'moving',
          label: t('uxStatusMoving'),
          value: counts.moving,
          color: malveon.status.moving,
        },
        {
          key: 'stopped',
          label: t('uxStatusStopped'),
          value: counts.stopped,
          color: malveon.status.stopped,
        },
        {
          key: 'offline',
          label: t('admKpiNoSignal'),
          value: counts.offline + counts.nodata,
          color: malveon.status.offline,
        },
      ]}
    />
  );
};

export default FleetKpis;
