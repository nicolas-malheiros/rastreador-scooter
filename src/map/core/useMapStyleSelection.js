import { useMemo } from 'react';
import { useTheme } from '@mui/material';
import { useAttributePreference, usePreference } from '../../common/util/preferences';
import usePersistedState from '../../common/util/usePersistedState';
import { useTranslation } from '../../common/components/LocalizationProvider';
import useMapStyles, {
  AUTO_MAP_STYLE,
  DARK_MAP_STYLE,
  DEFAULT_ACTIVE_MAP_STYLES,
  LIGHT_MAP_STYLE,
} from './useMapStyles';

// Estilo de mapa escolhido (persistido) e lista para o seletor. Compartilhado entre o MapView e
// o botão de camadas da home (o usePersistedState sincroniza as instâncias).
const useMapStyleSelection = () => {
  const theme = useTheme();
  const t = useTranslation();

  const mapStyles = useMapStyles();
  const activeMapStyles = useAttributePreference('activeMapStyles', DEFAULT_ACTIVE_MAP_STYLES);
  const [selectedStyleId, setSelectedStyleId] = usePersistedState(
    'selectedMapStyle',
    usePreference('map', AUTO_MAP_STYLE),
  );

  const styles = useMemo(() => {
    const activeIds = activeMapStyles.split(',');
    const filtered = mapStyles.filter((s) => s.available && activeIds.includes(s.id));
    return filtered.length
      ? filtered
      : mapStyles.filter((s) => s.id === LIGHT_MAP_STYLE || s.id === DARK_MAP_STYLE);
  }, [mapStyles, activeMapStyles]);

  const switcherStyles = useMemo(
    () => [{ id: AUTO_MAP_STYLE, title: t('mapStyleAutomatic') }, ...styles],
    [styles, t],
  );

  const themeStyleId = theme.palette.mode === 'dark' ? DARK_MAP_STYLE : LIGHT_MAP_STYLE;
  const resolvedStyle =
    selectedStyleId === AUTO_MAP_STYLE
      ? styles.find((s) => s.id === themeStyleId) || styles[0]
      : styles.find((s) => s.id === selectedStyleId);

  return {
    styles: switcherStyles,
    selectedId: resolvedStyle ? selectedStyleId : AUTO_MAP_STYLE,
    resolvedStyle,
    setSelectedId: setSelectedStyleId,
  };
};

export default useMapStyleSelection;
