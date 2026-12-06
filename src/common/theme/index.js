import { useMemo } from 'react';
import { createTheme } from '@mui/material/styles';
import palette from './palette';
import dimensions from './dimensions';
import components from './components';
import tokens, { malveonTokens } from './tokens';

const { size, weight } = tokens.typography;
const rem = (px) => `${px / 16}rem`;

const typography = {
  fontFamily: tokens.typography.fontFamily,
  fontWeightRegular: 400,
  fontWeightMedium: weight.medium,
  fontWeightBold: weight.bold,
  h1: { fontSize: rem(size.xxl), fontWeight: weight.bold, letterSpacing: '-0.02em' },
  h2: { fontSize: rem(size.xl), fontWeight: weight.bold, letterSpacing: '-0.01em' },
  h3: { fontSize: rem(size.lg), fontWeight: weight.bold },
  h4: { fontSize: rem(size.lg), fontWeight: weight.semibold },
  h5: { fontSize: rem(size.md), fontWeight: weight.semibold },
  h6: { fontSize: rem(size.md), fontWeight: weight.semibold },
  subtitle1: { fontSize: rem(size.md), fontWeight: weight.medium },
  subtitle2: { fontSize: rem(size.sm), fontWeight: weight.semibold },
  body1: { fontSize: rem(size.md) },
  body2: { fontSize: rem(size.sm) },
  caption: { fontSize: rem(size.xs) },
  button: { fontWeight: weight.semibold, textTransform: 'none', letterSpacing: 0 },
  overline: { fontSize: rem(size.xs), fontWeight: weight.semibold, letterSpacing: '0.04em' },
};

export default (server, darkMode, direction) =>
  useMemo(
    () =>
      createTheme({
        typography,
        palette: palette(server, darkMode),
        direction,
        dimensions,
        components,
        malveon: malveonTokens(darkMode),
      }),
    [server, darkMode, direction],
  );
