import tokens from './tokens';

const { radius, spacing } = tokens;
const shadowsOf = (theme) => theme.malveon?.shadow ?? tokens.shadows.light;

export default {
  MuiUseMediaQuery: {
    defaultProps: {
      noSsr: true,
    },
  },
  MuiButton: {
    defaultProps: {
      disableElevation: true,
    },
    styleOverrides: {
      root: {
        textTransform: 'none',
        borderRadius: radius.control,
        fontWeight: tokens.typography.weight.semibold,
      },
      sizeSmall: {
        minHeight: 32,
      },
      sizeMedium: {
        height: '40px',
      },
      sizeLarge: {
        minHeight: spacing.buttonHeightMobile,
        fontSize: '1rem',
      },
    },
  },
  // Alvo de toque ≥ 44px (plano 2.1/4.3): o IconButton médio padrão do MUI tem 40px.
  // Os pequenos dentro de campos (ex.: olho da senha) ganham a área por um ::after invisível,
  // sem mudar a altura do campo.
  MuiIconButton: {
    styleOverrides: {
      sizeMedium: {
        minWidth: spacing.touchTarget,
        minHeight: spacing.touchTarget,
      },
      root: {
        '.MuiInputAdornment-root &::after': {
          content: '""',
          position: 'absolute',
          top: '50%',
          left: '50%',
          width: spacing.touchTarget,
          height: spacing.touchTarget,
          transform: 'translate(-50%, -50%)',
        },
      },
    },
  },
  MuiFab: {
    styleOverrides: {
      root: ({ theme }) => ({ textTransform: 'none', boxShadow: shadowsOf(theme).md }),
    },
  },
  MuiTab: {
    styleOverrides: {
      root: { textTransform: 'none', fontWeight: tokens.typography.weight.semibold },
    },
  },
  MuiToggleButton: {
    styleOverrides: {
      root: { textTransform: 'none' },
    },
  },
  MuiCard: {
    defaultProps: {
      elevation: 0,
    },
    styleOverrides: {
      root: ({ theme }) => ({
        borderRadius: radius.card,
        boxShadow: shadowsOf(theme).sm,
      }),
    },
  },
  MuiChip: {
    styleOverrides: {
      root: {
        borderRadius: radius.pill,
        fontWeight: tokens.typography.weight.medium,
      },
    },
  },
  MuiOutlinedInput: {
    styleOverrides: {
      root: ({ theme }) => ({
        backgroundColor: theme.palette.background.default,
        borderRadius: radius.control,
      }),
    },
  },
  MuiDialog: {
    styleOverrides: {
      paper: ({ theme }) => ({
        borderRadius: radius.card,
        boxShadow: shadowsOf(theme).lg,
        backgroundImage: 'none',
      }),
    },
  },
  MuiMenu: {
    styleOverrides: {
      paper: ({ theme }) => ({
        borderRadius: radius.control,
        boxShadow: shadowsOf(theme).md,
      }),
    },
  },
  MuiBottomNavigation: {
    styleOverrides: {
      root: ({ theme }) => ({
        height: spacing.bottomNavHeight,
        backgroundColor: theme.palette.background.paper,
      }),
    },
  },
  MuiBottomNavigationAction: {
    styleOverrides: {
      root: ({ theme }) => ({
        minWidth: 0,
        color: theme.palette.text.secondary,
        '&.Mui-selected': { color: theme.palette.primary.main },
      }),
      label: {
        fontSize: '0.75rem',
        fontWeight: tokens.typography.weight.medium,
        '&.Mui-selected': {
          fontSize: '0.75rem',
          fontWeight: tokens.typography.weight.semibold,
        },
      },
    },
  },
  MuiFormControl: {
    defaultProps: {
      size: 'small',
    },
  },
  MuiSnackbar: {
    defaultProps: {
      anchorOrigin: {
        vertical: 'bottom',
        horizontal: 'center',
      },
    },
  },
  MuiSnackbarContent: {
    styleOverrides: {
      root: { borderRadius: radius.control },
    },
  },
  MuiTooltip: {
    defaultProps: {
      enterDelay: 500,
      enterNextDelay: 500,
    },
  },
  MuiTableCell: {
    styleOverrides: {
      root: ({ theme }) => ({
        '@media print': {
          color: theme.palette.alwaysDark.main,
        },
      }),
    },
  },
};
