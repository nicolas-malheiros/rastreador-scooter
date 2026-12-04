import { Typography, Box, useTheme } from '@mui/material';

const LogoImage = ({ color }) => {
  const theme = useTheme();

  const isSidebar = color === theme.palette.secondary.contrastText;

  const iconBgColor = isSidebar ? '#ffffff' : theme.palette.primary.main;
  const iconTextColor = isSidebar ? theme.palette.primary.main : '#ffffff';

  const textColor = isSidebar ? '#ffffff' : theme.palette.text.primary;
  const subtitleColor = isSidebar ? 'rgba(255, 255, 255, 0.8)' : theme.palette.text.secondary;

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        m: 2,
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center' }}>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: iconTextColor,
            backgroundColor: iconBgColor,
            width: '48px',
            height: '48px',
            fontSize: '2.2rem',
            fontWeight: '900',
            borderRadius: '10px',
            mr: 1.5,
            boxShadow: '0 4px 6px rgba(0,0,0,0.1)',
          }}
        >
          M
        </Box>
        <Typography
          variant="h3"
          sx={{ fontWeight: '800', color: textColor, letterSpacing: '2px', m: 0 }}
        >
          ALVEON
        </Typography>
      </Box>
      <Typography
        variant="subtitle2"
        sx={{
          color: subtitleColor,
          letterSpacing: '4px',
          textTransform: 'uppercase',
          mt: 1,
          fontWeight: '700',
        }}
      >
        Enterprise SaaS
      </Typography>
    </Box>
  );
};

export default LogoImage;
