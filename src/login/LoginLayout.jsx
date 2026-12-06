import { useSelector } from 'react-redux';
import { Box } from '@mui/material';
import { ThemeProvider } from '@mui/material/styles';
import useAppTheme from '../common/theme';
import { useLocalization } from '../common/components/LocalizationProvider';

// Login, cadastro e recuperação de senha: sempre na identidade escura da marca,
// independente do tema escolhido no app.
const LoginLayout = ({ children, onSubmit }) => {
  const server = useSelector((state) => state.session.server);
  const { direction } = useLocalization();
  const brandTheme = useAppTheme(server, true, direction);
  const { malveon } = brandTheme;

  return (
    <ThemeProvider theme={brandTheme}>
      <Box
        component="main"
        sx={{
          position: 'relative',
          flex: 1,
          minHeight: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflowY: 'auto',
          color: 'text.primary',
          backgroundColor: malveon.brand.ink,
          backgroundImage: `radial-gradient(120% 70% at 50% -10%, ${malveon.brand.main}33 0%, transparent 60%), radial-gradient(80% 50% at 100% 110%, ${malveon.brand.dark}26 0%, transparent 60%)`,
          px: 2,
          pt: 'calc(48px + env(safe-area-inset-top, 0px))',
          pb: 'calc(32px + env(safe-area-inset-bottom, 0px))',
        }}
      >
        <Box
          component="form"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit?.(event);
          }}
          sx={{ width: '100%', maxWidth: 400 }}
        >
          {children}
        </Box>
      </Box>
    </ThemeProvider>
  );
};

export default LoginLayout;
