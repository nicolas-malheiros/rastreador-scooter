import {
  Box,
  Card,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';

// Grupo de linhas no estilo "ajustes do celular": título pequeno + cartão com divisórias.
export const ListCard = ({ title, children, sx }) => {
  const { malveon } = useTheme();
  return (
    <Box component="section" sx={{ mb: 3, ...sx }}>
      {title && (
        <Typography
          component="h2"
          color="text.secondary"
          sx={{
            px: 1,
            mb: 1,
            fontSize: malveon.typography.size.sm,
            fontWeight: malveon.typography.weight.semibold,
          }}
        >
          {title}
        </Typography>
      )}
      <Card
        elevation={0}
        sx={{
          borderRadius: `${malveon.radius.card}px`,
          border: `1px solid ${malveon.surface.border}`,
          boxShadow: malveon.shadow.sm,
        }}
      >
        <List
          disablePadding
          sx={{
            '& > li + li': { borderTop: `1px solid ${malveon.surface.border}` },
          }}
        >
          {children}
        </List>
      </Card>
    </Box>
  );
};

// Linha: ícone, título, texto de apoio e, opcionalmente, ação (onClick/href/to) ou conteúdo à direita.
export const ListRow = ({
  icon,
  title,
  description,
  onClick,
  href,
  component,
  to,
  end,
  color,
  chevron = true,
  labelRow = false,
  children,
}) => {
  const { malveon } = useTheme();
  const content = (
    <>
      {icon && (
        <ListItemIcon sx={{ color: color || 'text.secondary', minWidth: 48 }}>{icon}</ListItemIcon>
      )}
      <ListItemText
        primary={title}
        secondary={description}
        slotProps={{
          primary: {
            sx: { fontWeight: malveon.typography.weight.medium, color: color || 'text.primary' },
          },
          secondary: { sx: { overflowWrap: 'anywhere' } },
        }}
      />
      {end}
      {(onClick || href || to) && chevron && !end && <ChevronRightIcon color="action" />}
    </>
  );

  if (onClick || href || to) {
    const linkProps = href
      ? { component: 'a', href, target: '_blank', rel: 'noopener noreferrer' }
      : {};
    return (
      <ListItem disablePadding>
        <ListItemButton
          onClick={onClick}
          component={to ? component : linkProps.component}
          to={to}
          href={linkProps.href}
          target={linkProps.target}
          rel={linkProps.rel}
          sx={{ minHeight: 64, px: 2 }}
        >
          {content}
        </ListItemButton>
      </ListItem>
    );
  }
  return (
    // labelRow: a linha inteira é o <label> do controle (ex.: interruptor), alvo de toque de 64px
    <ListItem
      component={labelRow ? 'label' : 'li'}
      sx={{
        minHeight: 64,
        px: 2,
        flexWrap: children ? 'wrap' : 'nowrap',
        ...(labelRow && { cursor: 'pointer' }),
      }}
    >
      {content}
      {children}
    </ListItem>
  );
};
