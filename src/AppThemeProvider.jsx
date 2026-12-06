import { useEffect } from 'react';
import { useSelector } from 'react-redux';
import { ThemeProvider, useMediaQuery } from '@mui/material';
import { CacheProvider } from '@emotion/react';
import createCache from '@emotion/cache';
import { prefixer } from 'stylis';
import rtlPlugin from 'stylis-plugin-rtl';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import theme from './common/theme';
import { useLocalization } from './common/components/LocalizationProvider';

const cache = {
  ltr: createCache({
    key: 'muiltr',
    stylisPlugins: [prefixer],
  }),
  rtl: createCache({
    key: 'muirtl',
    stylisPlugins: [prefixer, rtlPlugin],
  }),
};

// Leva as cores do tema atual para o CSS global (fundo do body, Loader do index.html e
// barra do navegador), evitando o "flash" escuro/claro antes e entre as telas.
const useDocumentColors = (themeInstance) => {
  const { palette, malveon } = themeInstance;
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--malveon-bg', palette.background.default);
    root.style.setProperty('--malveon-brand', palette.primary.main);
    root.style.setProperty('--malveon-track', malveon.surface.border);
    root.style.colorScheme = palette.mode;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', palette.background.default);
  }, [palette.background.default, palette.primary.main, palette.mode, malveon.surface.border]);
};

// Tema do usuário: user.attributes.darkMode (true/false) vence; sem escolha, o do servidor;
// sem nenhum dos dois, segue o sistema.
export const useDarkMode = () => {
  const userDarkMode = useSelector((state) => state.session.user?.attributes?.darkMode);
  const serverDarkMode = useSelector((state) => state.session.server?.attributes?.darkMode);
  const preferDarkMode = useMediaQuery('(prefers-color-scheme: dark)');
  if (userDarkMode !== undefined && userDarkMode !== null) return Boolean(userDarkMode);
  if (serverDarkMode !== undefined && serverDarkMode !== null) return Boolean(serverDarkMode);
  return preferDarkMode;
};

const AppThemeProvider = ({ children }) => {
  const server = useSelector((state) => state.session.server);
  const { direction } = useLocalization();
  const darkMode = useDarkMode();

  const themeInstance = theme(server, darkMode, direction);
  useDocumentColors(themeInstance);

  return (
    <CacheProvider value={cache[direction]}>
      <ThemeProvider theme={themeInstance}>{children}</ThemeProvider>
    </CacheProvider>
  );
};

export default AppThemeProvider;
