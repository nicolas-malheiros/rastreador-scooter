import { useSelector } from 'react-redux';
import { Box } from '@mui/material';
import { useTheme } from '@mui/material/styles';

// Barra de movimento/parada. Sem `segments`, lê as últimas 24 h do MotionController
// (state.motion, usado na lista quando `deviceSecondary = motion`). Com `segments`
// ([{ type: 'moving' | 'stopped', value }]), desenha o que receber (linha do dia no Histórico).
const MotionBar = ({ deviceId, segments: segmentsProp, height = 8, width, label }) => {
  const { malveon, palette } = useTheme();
  const stored = useSelector((state) => state.motion?.items?.[deviceId]);
  const segments = segmentsProp || stored || [];

  const colors = {
    moving: malveon.status.moving,
    stopped: palette.action.disabledBackground,
  };

  return (
    <Box
      component="span"
      role={label ? 'img' : undefined}
      aria-label={label}
      sx={{
        display: 'inline-flex',
        width: width ?? (segmentsProp ? '100%' : 128),
        height,
        borderRadius: `${malveon.radius.pill}px`,
        overflow: 'hidden',
        backgroundColor: palette.action.disabledBackground,
      }}
    >
      {segments.map((segment, segmentIndex) => (
        <span
          key={segmentIndex}
          style={{
            flexGrow: segment.value,
            flexBasis: 0,
            minWidth: segment.type === 'moving' ? 2 : 0,
            backgroundColor: colors[segment.type] || colors.stopped,
          }}
        />
      ))}
    </Box>
  );
};

export default MotionBar;
