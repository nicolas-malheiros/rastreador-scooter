import { Box, Typography } from '@mui/material';
import MalveonMark from '../common/components/MalveonMark';

// Logo completo: símbolo + nome "Malveon" numa peça só (nada de "M" + "ALVEON").
const LogoImage = ({ size = 44 }) => (
  <Box
    sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1.5 }}
    role="img"
    aria-label="Malveon"
  >
    <MalveonMark size={size} />
    <Typography
      component="span"
      aria-hidden
      sx={{
        fontSize: size * 0.68,
        fontWeight: 700,
        letterSpacing: '-0.02em',
        lineHeight: 1,
        color: 'text.primary',
      }}
    >
      Malveon
    </Typography>
  </Box>
);

export default LogoImage;
