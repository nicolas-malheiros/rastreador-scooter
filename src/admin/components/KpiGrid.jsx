import { Box, Card, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';

// Grade de indicadores do Modo administrador. items: [{ key, label, value, color }].
const KpiGrid = ({ items, columns = 4, sx }) => {
  const { malveon } = useTheme();

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: {
          xs: 'repeat(2, minmax(0, 1fr))',
          md: `repeat(${columns}, minmax(0, 1fr))`,
        },
        gap: 1.5,
        ...sx,
      }}
    >
      {items.map((item) => (
        <Card
          key={item.key}
          elevation={0}
          sx={{
            p: 2,
            minWidth: 0,
            borderRadius: `${malveon.radius.card}px`,
            border: `1px solid ${malveon.surface.border}`,
            boxShadow: malveon.shadow.sm,
          }}
        >
          <Typography
            noWrap
            component="div"
            color="text.secondary"
            sx={{
              fontSize: malveon.typography.size.sm,
              fontWeight: malveon.typography.weight.medium,
            }}
          >
            {item.label}
          </Typography>
          <Typography
            noWrap
            component="div"
            sx={{
              mt: 0.5,
              fontSize: malveon.typography.size.xl,
              fontWeight: malveon.typography.weight.bold,
              lineHeight: 1.2,
              color: item.color || 'text.primary',
            }}
          >
            {item.value}
          </Typography>
        </Card>
      ))}
    </Box>
  );
};

export default KpiGrid;
