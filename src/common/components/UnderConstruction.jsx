import ConstructionIcon from '@mui/icons-material/Construction';
import EmptyState from './EmptyState';
import { useTranslation } from './LocalizationProvider';

// Placeholder da Fase 0 para as telas novas da 2.0 (cada frente substitui o seu).
const UnderConstruction = () => {
  const t = useTranslation();
  return (
    <EmptyState
      icon={<ConstructionIcon />}
      title={t('uxUnderConstructionTitle')}
      description={t('uxUnderConstructionText')}
    />
  );
};

export default UnderConstruction;
