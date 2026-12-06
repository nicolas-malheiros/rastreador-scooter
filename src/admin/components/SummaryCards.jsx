import { useTheme } from '@mui/material/styles';
import { formatBRL, STATUS_COLORS } from '../subscription';
import useAdminTranslation from './useAdminTranslation';
import KpiGrid from './KpiGrid';

// Resumo de Clientes & Assinaturas (ativos, vencendo, vencidos, receita mensal).
const SummaryCards = ({ summary, sx }) => {
  const theme = useTheme();
  const t = useAdminTranslation();

  return (
    <KpiGrid
      sx={sx}
      items={[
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
      ]}
    />
  );
};

export default SummaryCards;
