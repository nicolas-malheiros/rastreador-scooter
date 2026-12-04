import { Box, Card, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { formatBRL, STATUS_COLORS } from '../subscription';
import useAdminTranslation from './useAdminTranslation';

const SummaryCards = ({ summary }) => {
  const theme = useTheme();
  const t = useAdminTranslation();
  const dark = theme.palette.mode === 'dark';

  const cards = [
    {
      key: 'active',
      label: t('subscriptionActiveClients'),
      value: summary.active,
      color: STATUS_COLORS.active,
    },
    {
      key: 'expiring',
      label: t('subscriptionExpiringClients'),
      value: summary.expiring,
      color: STATUS_COLORS.expiring,
    },
    {
      key: 'expired',
      label: t('subscriptionExpiredClients'),
      value: summary.expired,
      color: STATUS_COLORS.expired,
    },
    {
      key: 'mrr',
      label: t('subscriptionMrr'),
      value: formatBRL(summary.mrr),
      color: theme.palette.primary.main,
    },
  ];

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' },
        gap: 1.5,
        px: 2,
        pt: 2,
      }}
    >
      {cards.map((card) => (
        <Card
          key={card.key}
          elevation={0}
          sx={{
            p: 1.5,
            borderRadius: 2,
            border: `1px solid ${dark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)'}`,
            borderTop: `3px solid ${card.color}`,
            minWidth: 0,
          }}
        >
          <Typography
            variant="caption"
            color="textSecondary"
            noWrap
            component="div"
            sx={{ fontWeight: 700, letterSpacing: '0.4px', textTransform: 'uppercase' }}
          >
            {card.label}
          </Typography>
          <Typography
            variant="h5"
            noWrap
            sx={{ color: card.color, fontWeight: 900, lineHeight: 1.2, mt: 0.5 }}
          >
            {card.value}
          </Typography>
        </Card>
      ))}
    </Box>
  );
};

export default SummaryCards;
