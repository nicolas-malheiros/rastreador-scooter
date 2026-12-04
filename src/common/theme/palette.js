import { grey, green } from '@mui/material/colors';
import tokens from './tokens';

const validatedColor = (color) => (/^#([0-9A-Fa-f]{3}){1,2}$/.test(color) ? color : null);

export default (server, darkMode) => ({
  mode: darkMode ? 'dark' : 'light',
  background: {
    default: darkMode ? tokens.surfaces.dark.background : tokens.surfaces.light.background,
    paper: darkMode ? tokens.surfaces.dark.paper : tokens.surfaces.light.paper,
  },
  primary: {
    main: validatedColor(server?.attributes?.colorPrimary) || tokens.brand.main,
  },
  secondary: {
    main:
      validatedColor(server?.attributes?.colorSecondary) || (darkMode ? green[200] : green[800]),
  },
  neutral: {
    main: grey[500],
  },
  geometry: {
    main: '#3bb2d0',
  },
  alwaysDark: {
    main: grey[900],
  },
});
