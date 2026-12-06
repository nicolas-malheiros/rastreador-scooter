import { useState } from 'react';
import { Box, Fab, Snackbar, Tooltip, Zoom } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import LayersOutlinedIcon from '@mui/icons-material/LayersOutlined';
import MyLocationIcon from '@mui/icons-material/MyLocation';
import CenterFocusStrongOutlinedIcon from '@mui/icons-material/CenterFocusStrongOutlined';
import { useTranslation } from '../../common/components/LocalizationProvider';
import useMapStyleSelection from '../core/useMapStyleSelection';
import MapSwitcher from './MapSwitcher';

// Os únicos controles do mapa do cliente: camadas, minha localização e centralizar na scooter.
// `bottom`: área coberta embaixo (sheet), para os botões ficarem logo acima dela.
const MapHomeControls = ({
  bottom = 0,
  hidden,
  onCenter,
  canCenter,
  onLocate,
  locationError,
  onLocationErrorClose,
  showPreferences,
}) => {
  const theme = useTheme();
  const t = useTranslation();
  const { malveon } = theme;

  const [layersAnchorEl, setLayersAnchorEl] = useState(null);

  const { styles, selectedId, setSelectedId } = useMapStyleSelection();

  const fabSx = {
    width: malveon.spacing.buttonHeightMobile,
    height: malveon.spacing.buttonHeightMobile,
    backgroundColor: 'background.paper',
    color: 'text.primary',
    boxShadow: malveon.shadow.md,
    '&:hover': { backgroundColor: 'background.paper' },
  };

  const buttons = [
    {
      key: 'layers',
      title: t('mapLayers'),
      icon: <LayersOutlinedIcon />,
      onClick: (event) => setLayersAnchorEl(event.currentTarget),
    },
    { key: 'locate', title: t('mapMyLocation'), icon: <MyLocationIcon />, onClick: onLocate },
    ...(canCenter
      ? [
          {
            key: 'center',
            title: t('mapCenterScooter'),
            icon: <CenterFocusStrongOutlinedIcon />,
            onClick: onCenter,
          },
        ]
      : []),
  ];

  return (
    <>
      <Box
        sx={{
          position: 'absolute',
          right: theme.spacing(2),
          bottom: `calc(${bottom}px + ${theme.spacing(2)})`,
          zIndex: 5,
          display: 'flex',
          flexDirection: 'column',
          gap: 1.5,
          transition: 'bottom 250ms ease-out',
          pointerEvents: 'none',
        }}
      >
        {buttons.map((button) => (
          <Zoom key={button.key} in={!hidden} unmountOnExit>
            <Box sx={{ pointerEvents: 'auto' }}>
              <Tooltip title={button.title} placement="left">
                <Fab size="medium" aria-label={button.title} onClick={button.onClick} sx={fabSx}>
                  {button.icon}
                </Fab>
              </Tooltip>
            </Box>
          </Zoom>
        ))}
      </Box>
      <MapSwitcher
        styles={styles}
        selectedId={selectedId}
        onSelect={setSelectedId}
        anchorEl={layersAnchorEl}
        onClose={() => setLayersAnchorEl(null)}
        showPreferences={showPreferences}
      />
      <Snackbar
        open={locationError}
        autoHideDuration={4000}
        onClose={onLocationErrorClose}
        message={t('mapLocationError')}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      />
    </>
  );
};

export default MapHomeControls;
