import { useCallback } from 'react';
import { useTranslation } from '../../common/components/LocalizationProvider';
import en from '../../resources/l10n/en.json';

// Tradução com fallback para inglês (idiomas sem as chaves novas) e
// interpolação simples: t('chave', { days: 3 }) troca "{days}" por 3.
const useAdminTranslation = () => {
  const t = useTranslation();
  return useCallback(
    (key, params) => {
      let text = t(key) || en[key] || key;
      if (params) {
        Object.entries(params).forEach(([name, value]) => {
          text = text.replaceAll(`{${name}}`, value);
        });
      }
      return text;
    },
    [t],
  );
};

export default useAdminTranslation;
