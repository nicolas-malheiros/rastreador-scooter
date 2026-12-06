import { Box, Chip } from '@mui/material';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import dayjs from 'dayjs';
import { useTranslation } from '../common/components/LocalizationProvider';

export const DATE_FORMAT = 'YYYY-MM-DD';

// Hoje / Ontem / Calendário (input de data nativo: sem dependência nova).
const DayPicker = ({ value, onChange }) => {
  const t = useTranslation();
  const today = dayjs().format(DATE_FORMAT);
  const yesterday = dayjs().subtract(1, 'day').format(DATE_FORMAT);
  const custom = value !== today && value !== yesterday;

  const chipSx = { height: 44, px: 0.5, fontWeight: 600, fontSize: '0.875rem' };

  const openPicker = (event) => {
    try {
      event.currentTarget.showPicker?.();
    } catch {
      // navegadores sem showPicker abrem o seletor pelo próprio toque no input
    }
  };

  return (
    <Box
      sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}
      role="group"
      aria-label={t('historyPickDate')}
    >
      <Chip
        label={t('historyToday')}
        color={value === today ? 'primary' : 'default'}
        variant={value === today ? 'filled' : 'outlined'}
        onClick={() => onChange(today)}
        aria-pressed={value === today}
        sx={chipSx}
      />
      <Chip
        label={t('historyYesterday')}
        color={value === yesterday ? 'primary' : 'default'}
        variant={value === yesterday ? 'filled' : 'outlined'}
        onClick={() => onChange(yesterday)}
        aria-pressed={value === yesterday}
        sx={chipSx}
      />
      <Box
        sx={{
          position: 'relative',
          display: 'inline-flex',
          borderRadius: 999,
          '&:focus-within': {
            outline: '2px solid',
            outlineColor: 'primary.main',
            outlineOffset: 2,
          },
        }}
      >
        <Chip
          icon={<CalendarMonthIcon />}
          label={custom ? dayjs(value).format('ddd, DD/MM/YYYY') : t('historyPickDate')}
          color={custom ? 'primary' : 'default'}
          variant={custom ? 'filled' : 'outlined'}
          sx={{ ...chipSx, pointerEvents: 'none' }}
          tabIndex={-1}
          aria-hidden
        />
        <Box
          component="input"
          type="date"
          value={value}
          max={today}
          aria-label={t('historyPickDate')}
          onClick={openPicker}
          onChange={(event) => event.target.value && onChange(event.target.value)}
          sx={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            opacity: 0,
            cursor: 'pointer',
            border: 0,
            p: 0,
            m: 0,
          }}
        />
      </Box>
    </Box>
  );
};

export default DayPicker;
