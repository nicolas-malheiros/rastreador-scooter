import { IconButton, InputAdornment, TextField } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import SearchIcon from '@mui/icons-material/Search';
import CloseIcon from '@mui/icons-material/Close';
import { useTranslation } from '../common/components/LocalizationProvider';

// Busca compacta da home (só aparece com 4+ scooters). Sem "+" e sem troca de tema: cadastro
// fica no Modo administrador e o tema em Conta > Aparência.
const MainToolbar = ({ keyword, setKeyword, sx }) => {
  const t = useTranslation();
  const { malveon } = useTheme();

  return (
    <TextField
      size="small"
      fullWidth
      value={keyword}
      onChange={(event) => setKeyword(event.target.value)}
      placeholder={t('homeSearchPlaceholder')}
      slotProps={{
        htmlInput: { 'aria-label': t('homeSearchPlaceholder') },
        input: {
          startAdornment: (
            <InputAdornment position="start">
              <SearchIcon fontSize="small" />
            </InputAdornment>
          ),
          endAdornment: keyword ? (
            <InputAdornment position="end">
              <IconButton
                size="small"
                edge="end"
                aria-label={t('homeSearchClear')}
                onClick={() => setKeyword('')}
              >
                <CloseIcon fontSize="small" />
              </IconButton>
            </InputAdornment>
          ) : null,
          sx: {
            minHeight: malveon.spacing.touchTarget,
            borderRadius: `${malveon.radius.pill}px`,
            backgroundColor: 'background.paper',
          },
        },
      }}
      sx={{ pointerEvents: 'auto', ...sx }}
    />
  );
};

export default MainToolbar;
