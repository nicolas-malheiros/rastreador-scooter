import { useMemo } from 'react';
import { useSelector } from 'react-redux';

const matches = (device, keyword) =>
  [device.name, device.uniqueId, device.phone, device.model, device.contact].some(
    (value) => value && value.toLowerCase().includes(keyword),
  );

// Scooters e posições da home filtradas pela busca, em ordem alfabética. Os filtros de grupo e
// cerca da v1 saíram da home (continuam nos relatórios do Modo administrador).
const useFilter = (keyword, positions) => {
  const devices = useSelector((state) => state.devices.items);

  return useMemo(() => {
    const lowerCaseKeyword = keyword.trim().toLowerCase();
    const filteredDevices = Object.values(devices)
      .filter((device) => !lowerCaseKeyword || matches(device, lowerCaseKeyword))
      .sort((device1, device2) => (device1.name || '').localeCompare(device2.name || ''));
    const ids = new Set(filteredDevices.map((device) => device.id));
    const filteredPositions = Object.values(positions).filter((position) =>
      ids.has(position.deviceId),
    );
    return { filteredDevices, filteredPositions };
  }, [keyword, devices, positions]);
};

export default useFilter;
