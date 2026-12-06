// Tokens de design da Malveon 2.0: a única fonte de cores, raios, sombras, espaçamento e
// tipografia. Componentes leem via `useTheme().malveon` (nunca cor fixa).

const brand = {
  main: '#10b981',
  dark: '#059669',
  light: '#34d399',
  ink: '#0f1115',
  contrastText: '#ffffff',
};

const surfaces = {
  light: {
    background: '#f3f4f6',
    paper: '#ffffff',
    elevated: '#ffffff',
    sunken: '#e9ebef',
    border: 'rgba(15, 17, 21, 0.08)',
    textPrimary: '#0f1115',
    textSecondary: '#4b5563',
    textDisabled: '#9ca3af',
  },
  dark: {
    background: '#0f1115',
    paper: '#14171c',
    elevated: '#1b1f26',
    sunken: '#0a0c0f',
    border: 'rgba(255, 255, 255, 0.08)',
    textPrimary: '#f3f4f6',
    textSecondary: '#9ca3af',
    textDisabled: '#6b7280',
  },
};

// Cores de status da scooter (ver src/common/util/vehicleStatus.js).
const status = {
  moving: '#22c55e',
  stopped: '#0ea5e9',
  offline: '#9ca3af',
  nodata: '#f59e0b',
};

const danger = '#ef4444';
const warning = '#f59e0b';

const radius = {
  control: 12,
  card: 20,
  sheet: 28,
  pill: 999,
};

const shadows = {
  light: {
    sm: '0 1px 2px rgba(15, 17, 21, 0.06), 0 1px 3px rgba(15, 17, 21, 0.10)',
    md: '0 4px 12px rgba(15, 17, 21, 0.10)',
    lg: '0 12px 32px rgba(15, 17, 21, 0.16)',
  },
  dark: {
    sm: '0 1px 2px rgba(0, 0, 0, 0.40)',
    md: '0 4px 12px rgba(0, 0, 0, 0.45)',
    lg: '0 12px 32px rgba(0, 0, 0, 0.55)',
  },
};

const spacing = {
  base: 4,
  touchTarget: 44,
  buttonHeightMobile: 48,
  bottomNavHeight: 64,
  navRailWidth: 72,
};

// Inter auto-hospedada (@fontsource/inter, latin 400–700), importada no AppThemeProvider.
const typography = {
  fontFamily: 'Inter,system-ui,-apple-system,Segoe UI,Roboto,Helvetica Neue,Arial,sans-serif',
  size: { xs: 12, sm: 14, md: 16, lg: 20, xl: 24, xxl: 32 },
  weight: { medium: 500, semibold: 600, bold: 700 },
};

const tokens = { brand, surfaces, status, danger, warning, radius, shadows, spacing, typography };

// Objeto exposto como `theme.malveon`, já resolvido para o modo atual.
export const malveonTokens = (darkMode) => ({
  mode: darkMode ? 'dark' : 'light',
  brand,
  surface: darkMode ? surfaces.dark : surfaces.light,
  surfaces,
  status,
  danger,
  warning,
  radius,
  shadow: darkMode ? shadows.dark : shadows.light,
  spacing,
  typography,
});

export default tokens;
