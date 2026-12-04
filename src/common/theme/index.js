import { useMemo } from 'react';
import { createTheme } from '@mui/material/styles';
import palette from './palette';
import dimensions from './dimensions';
import components from './components';
import tokens, { malveonTokens } from './tokens';

export default (server, darkMode, direction) =>
  useMemo(
    () =>
      createTheme({
        typography: {
          fontFamily: tokens.typography.fontFamily,
        },
        palette: palette(server, darkMode),
        direction,
        dimensions,
        components,
        malveon: malveonTokens(darkMode),
      }),
    [server, darkMode, direction],
  );
