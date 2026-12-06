import { Chip } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { STATUS_COLORS, STATUS_LABEL_KEYS } from '../subscription';
import useAdminTranslation from './useAdminTranslation';

const StatusChip = ({ status, size = 'small', onClick, selected, label }) => {
  const t = useAdminTranslation();
  const color = STATUS_COLORS[status] || STATUS_COLORS.suspended;
  const filled = selected === undefined || selected;
  return (
    <Chip
      size={size}
      label={label || t(STATUS_LABEL_KEYS[status])}
      onClick={onClick}
      sx={{
        fontWeight: 700,
        ...(onClick && { height: 36, px: 0.5 }),
        color: filled ? color : 'text.secondary',
        backgroundColor: filled ? alpha(color, 0.16) : 'transparent',
        border: `1px solid ${alpha(color, filled ? 0.5 : 0.25)}`,
        '&:hover': onClick ? { backgroundColor: alpha(color, 0.24) } : undefined,
      }}
    />
  );
};

export default StatusChip;
