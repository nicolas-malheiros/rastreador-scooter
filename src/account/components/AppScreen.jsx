import { Box, IconButton, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useNavigate } from 'react-router-dom';
import BackIcon from '../../common/components/BackIcon';
import { useTranslation } from '../../common/components/LocalizationProvider';

// Casca das telas do cliente (Conta, Alertas): título grande, coluna central de leitura e
// respiro para a barra inferior e a safe-area. Nunca rola na horizontal.
const AppScreen = ({ title, back, actions, children, maxWidth = 640 }) => {
  const { malveon } = useTheme();
  const navigate = useNavigate();
  const t = useTranslation();

  return (
    <Box sx={{ minHeight: '100%', minWidth: 0, bgcolor: 'background.default' }}>
      <Box
        sx={{
          width: '100%',
          maxWidth,
          mx: 'auto',
          px: 2,
          pt: 'calc(env(safe-area-inset-top, 0px) + 16px)',
          pb: 4,
          minWidth: 0,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2, minHeight: 48 }}>
          {back && (
            <IconButton
              edge="start"
              aria-label={t('accountBack')}
              onClick={() => (typeof back === 'string' ? navigate(back) : navigate(-1))}
            >
              <BackIcon />
            </IconButton>
          )}
          <Typography
            component="h1"
            noWrap
            sx={{
              flexGrow: 1,
              minWidth: 0,
              fontSize: malveon.typography.size.xl,
              fontWeight: malveon.typography.weight.bold,
            }}
          >
            {title}
          </Typography>
          {actions}
        </Box>
        {children}
      </Box>
    </Box>
  );
};

export default AppScreen;
