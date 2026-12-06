import { grey } from '@mui/material/colors';
import tokens from './tokens';

const validatedColor = (color) => (/^#([0-9A-Fa-f]{3}){1,2}$/.test(color) ? color : null);

export default (server, darkMode) => {
  const surface = darkMode ? tokens.surfaces.dark : tokens.surfaces.light;
  return {
    mode: darkMode ? 'dark' : 'light',
    background: {
      default: surface.background,
      paper: surface.paper,
    },
    text: {
      primary: surface.textPrimary,
      secondary: surface.textSecondary,
      disabled: surface.textDisabled,
    },
    divider: surface.border,
    primary: {
      main: validatedColor(server?.attributes?.colorPrimary) || tokens.brand.main,
      contrastText: tokens.brand.contrastText,
    },
    secondary: {
      main:
        validatedColor(server?.attributes?.colorSecondary) ||
        (darkMode ? tokens.brand.light : tokens.brand.dark),
      contrastText: tokens.brand.contrastText,
    },
    error: { main: tokens.danger },
    warning: { main: tokens.warning },
    success: { main: tokens.status.moving },
    info: { main: tokens.status.stopped },
    neutral: {
      main: grey[500],
    },
    geometry: {
      main: '#3bb2d0',
    },
    alwaysDark: {
      main: grey[900],
    },
  };
};
