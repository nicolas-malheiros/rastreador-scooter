import { Box } from '@mui/material';
import DeviceRow from './DeviceRow';
import useNow from './home/useNow';

// Lista de scooters da coluna do desktop. Os dispositivos já vêm do SocketController; a busca
// duplicada de /api/devices que existia aqui saiu (achado 33).
const DeviceList = ({ devices }) => {
  const now = useNow();

  return (
    <Box
      component="ul"
      sx={{ listStyle: 'none', m: 0, p: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}
    >
      {devices.map((device) => (
        <Box component="li" key={device.id}>
          <DeviceRow device={device} now={now} />
        </Box>
      ))}
    </Box>
  );
};

export default DeviceList;
