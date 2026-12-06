import { Box, Button, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';

// Estado vazio padrão: ícone/ilustração, título, texto e ação opcional.
// <EmptyState icon={<Icon />} title="..." description="..." actionLabel="..." onAction={fn} />
const EmptyState = ({ icon, title, description, actionLabel, onAction, sx }) => {
  const { malveon } = useTheme();

  return (
    <Box
      role="status"
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        gap: 1.5,
        px: 3,
        py: 6,
        minHeight: '100%',
        ...sx,
      }}
    >
      {icon && (
        <Box
          sx={{
            width: 72,
            height: 72,
            borderRadius: `${malveon.radius.pill}px`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'primary.main',
            backgroundColor: 'action.hover',
            '& svg': { fontSize: 36 },
          }}
        >
          {icon}
        </Box>
      )}
      {title && (
        <Typography
          component="h2"
          sx={{ fontSize: malveon.typography.size.lg, fontWeight: malveon.typography.weight.bold }}
        >
          {title}
        </Typography>
      )}
      {description && (
        <Typography color="text.secondary" sx={{ maxWidth: 360 }}>
          {description}
        </Typography>
      )}
      {actionLabel && onAction && (
        <Button
          variant="contained"
          disableElevation
          onClick={onAction}
          sx={{ mt: 1, minHeight: malveon.spacing.touchTarget }}
        >
          {actionLabel}
        </Button>
      )}
    </Box>
  );
};

export default EmptyState;
