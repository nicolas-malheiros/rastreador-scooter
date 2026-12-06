import { Box } from '@mui/material';
import { keyframes, useTheme } from '@mui/material/styles';
import { mapIcons } from '../../map/core/preloadImages';

const pulse = keyframes`
  0% { transform: scale(1); opacity: 0.45; }
  100% { transform: scale(1.6); opacity: 0; }
`;

// Avatar da scooter fora do mapa (fileira, lista): mesmo desenho do marcador, com anel de status.
const VehicleAvatar = ({ iconKey, status, size = 48, selected }) => {
  const { malveon } = useTheme();
  const color = malveon.status[status] || malveon.status.offline;
  const ring = selected ? 4 : 3;

  return (
    <Box sx={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      {status === 'moving' && (
        <Box
          aria-hidden
          sx={{
            position: 'absolute',
            inset: 0,
            borderRadius: '50%',
            backgroundColor: color,
            animation: `${pulse} 1.8s ease-out infinite`,
            '@media (prefers-reduced-motion: reduce)': { animation: 'none', opacity: 0.2 },
          }}
        />
      )}
      <Box
        sx={{
          position: 'relative',
          width: '100%',
          height: '100%',
          boxSizing: 'border-box',
          borderRadius: '50%',
          border: `2px solid ${malveon.surfaces.light.paper}`,
          padding: `${ring}px`,
          backgroundColor: color,
          boxShadow: malveon.shadow.sm,
        }}
      >
        <Box
          sx={{
            width: '100%',
            height: '100%',
            borderRadius: '50%',
            backgroundColor: malveon.surface.elevated,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Box
            aria-hidden
            sx={{
              width: '62%',
              height: '62%',
              backgroundColor: malveon.surface.textPrimary,
              maskImage: `url("${mapIcons[iconKey] || mapIcons.default}")`,
              maskSize: 'contain',
              maskRepeat: 'no-repeat',
              maskPosition: 'center',
              WebkitMaskImage: `url("${mapIcons[iconKey] || mapIcons.default}")`,
              WebkitMaskSize: 'contain',
              WebkitMaskRepeat: 'no-repeat',
              WebkitMaskPosition: 'center',
            }}
          />
        </Box>
      </Box>
    </Box>
  );
};

export default VehicleAvatar;
