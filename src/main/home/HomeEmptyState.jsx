import TwoWheelerIcon from '@mui/icons-material/TwoWheeler';
import EmptyState from '../../common/components/EmptyState';
import { useTranslation } from '../../common/components/LocalizationProvider';
import { supportWhatsappLink } from '../../admin/subscription';

// Usuário sem nenhuma scooter: mensagem amigável e atalho para o suporte no WhatsApp.
const HomeEmptyState = () => {
  const t = useTranslation();

  return (
    <EmptyState
      icon={<TwoWheelerIcon />}
      title={t('homeEmptyTitle')}
      description={t('homeEmptyText')}
      actionLabel={t('homeEmptyAction')}
      onAction={() =>
        window.open(supportWhatsappLink(t('homeEmptySupportMessage')), '_blank', 'noopener')
      }
    />
  );
};

export default HomeEmptyState;
