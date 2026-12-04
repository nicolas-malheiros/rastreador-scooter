import { useState, useEffect } from 'react';
import { useDispatch } from 'react-redux';
import {
  Divider,
  Typography,
  IconButton,
  Toolbar,
  Paper,
  Box,
  TextField,
  Button,
  Fab,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import Tooltip from '@mui/material/Tooltip';
import { makeStyles } from 'tss-react/mui';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import { useNavigate } from 'react-router-dom';
import MapView from '../map/core/MapView';
import MapCurrentLocation from '../map/MapCurrentLocation';
import MapGeofenceEdit from '../map/draw/MapGeofenceEdit';
import GeofencesList from './GeofencesList';
import { useTranslation } from '../common/components/LocalizationProvider';
import MapGeocoder from '../map/control/MapGeocoder';
import { errorsActions } from '../store';
import MapScale from '../map/MapScale';
import BackIcon from '../common/components/BackIcon';
import fetchOrThrow from '../common/util/fetchOrThrow';

const useStyles = makeStyles()((theme) => ({
  root: {
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
  },
  content: {
    flexGrow: 1,
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'row',
    [theme.breakpoints.down('sm')]: {
      flexDirection: 'column-reverse',
    },
  },
  drawer: {
    display: 'flex',
    flexDirection: 'column',
    [theme.breakpoints.up('sm')]: {
      width: theme.dimensions.drawerWidthDesktop,
    },
    [theme.breakpoints.down('sm')]: {
      height: theme.dimensions.drawerHeightPhone,
    },
  },
  mapContainer: {
    flexGrow: 1,
    [theme.breakpoints.down('sm')]: {
      minHeight: '50vh',
    },
  },
  title: {
    flexGrow: 1,
  },
  fileInput: {
    display: 'none',
  },
}));

const GeofencesPage = () => {
  const { classes } = useStyles();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const t = useTranslation();

  const [selectedGeofenceId, setSelectedGeofenceId] = useState();
  const theme = useTheme();
  const [drawingMode, setDrawingMode] = useState(false);
  const [newGeofenceName, setNewGeofenceName] = useState('');
  const [newGeofenceArea, setNewGeofenceArea] = useState(null);
  const [newFeatureId, setNewFeatureId] = useState(null);

  useEffect(() => {
    const handleStart = () => {
      setDrawingMode(true);
      setNewGeofenceName('');
      setNewGeofenceArea(null);
      setNewFeatureId(null);
    };
    const handleDrawn = (e) => {
      setNewGeofenceArea(e.detail.area);
      setNewFeatureId(e.detail.id);
    };
    document.addEventListener('startGeofenceDraw', handleStart);
    document.addEventListener('geofenceDrawn', handleDrawn);
    return () => {
      document.removeEventListener('startGeofenceDraw', handleStart);
      document.removeEventListener('geofenceDrawn', handleDrawn);
    };
  }, []);

  const handleSaveGeofence = () => {
    // We dispatch this to force MapGeofenceEdit to finish drawing and return the data
    document.dispatchEvent(new CustomEvent('requestSaveGeofence', { detail: newGeofenceName }));
  };

  const handleCancel = () => {
    setDrawingMode(false);
    if (newFeatureId)
      document.dispatchEvent(new CustomEvent('clearDraw', { detail: newFeatureId }));
    document.dispatchEvent(new CustomEvent('cancelGeofenceDraw'));
    navigate('/geofences');
  };

  useEffect(() => {
    const onGeofenceDataReady = async (e) => {
      const { area, id, name } = e.detail || {};
      if (!area) {
        dispatch(
          errorsActions.push(
            'Por favor, toque no mapa e feche a figura para desenhar a cerca primeiro.',
          ),
        );
        return;
      }
      const newItem = { name: name || t('sharedGeofence'), area };
      try {
        const response = await fetchOrThrow('/api/geofences', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newItem),
        });
        const item = await response.json();
        setDrawingMode(false);
        if (id) document.dispatchEvent(new CustomEvent('clearDraw', { detail: id }));
        navigate(`/settings/geofence/${item.id}`);
      } catch (error) {
        dispatch(errorsActions.push(error.message));
      }
    };
    document.addEventListener('geofenceDataReady', onGeofenceDataReady);
    return () => document.removeEventListener('geofenceDataReady', onGeofenceDataReady);
  }, [dispatch, navigate, t]);

  const handleFile = (event) => {
    const files = Array.from(event.target.files);
    const [file] = files;
    const reader = new FileReader();
    reader.onload = async () => {
      const xml = new DOMParser().parseFromString(reader.result, 'text/xml');
      const segment = xml.getElementsByTagName('trkseg')[0];
      const coordinates = Array.from(segment.getElementsByTagName('trkpt'))
        .map((point) => `${point.getAttribute('lat')} ${point.getAttribute('lon')}`)
        .join(', ');
      const area = `LINESTRING (${coordinates})`;
      const newItem = { name: t('sharedGeofence'), area };
      try {
        const response = await fetchOrThrow('/api/geofences', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newItem),
        });
        const item = await response.json();
        navigate(`/settings/geofence/${item.id}`);
      } catch (error) {
        dispatch(errorsActions.push(error.message));
      }
    };
    reader.onerror = (event) => {
      dispatch(errorsActions.push(event.target.error));
    };
    reader.readAsText(file);
  };

  return (
    <div className={classes.root}>
      <div className={classes.content}>
        {!drawingMode && (
          <Paper square className={classes.drawer}>
            <Toolbar>
              <IconButton edge="start" sx={{ mr: 2 }} onClick={() => navigate(-1)}>
                <BackIcon />
              </IconButton>
              <Typography variant="h6" className={classes.title}>
                {t('sharedGeofences')}
              </Typography>
              <label htmlFor="upload-gpx">
                <input
                  accept=".gpx"
                  id="upload-gpx"
                  type="file"
                  className={classes.fileInput}
                  onChange={handleFile}
                />
                <IconButton edge="end" component="span" onClick={() => {}}>
                  <Tooltip title={t('sharedUpload')}>
                    <UploadFileIcon />
                  </Tooltip>
                </IconButton>
              </label>
            </Toolbar>
            <Divider />
            <GeofencesList onGeofenceSelected={setSelectedGeofenceId} />
          </Paper>
        )}
        <div className={classes.mapContainer} style={{ position: 'relative' }}>
          <MapView>
            <MapGeofenceEdit selectedGeofenceId={selectedGeofenceId} />
          </MapView>
          {drawingMode && (
            <>
              <Box sx={{ position: 'absolute', top: 16, left: 16, right: 16, zIndex: 1000 }}>
                <Paper
                  sx={{
                    p: 2,
                    borderRadius: 4,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 1,
                    boxShadow: '0 4px 20px rgba(0,0,0,0.1)',
                  }}
                >
                  <TextField
                    fullWidth
                    variant="outlined"
                    label="Nome da Zona de Segurança"
                    value={newGeofenceName}
                    onChange={(e) => setNewGeofenceName(e.target.value)}
                  />
                  <Typography
                    variant="caption"
                    color="textSecondary"
                    align="center"
                    fontWeight="bold"
                  >
                    Toque no mapa para desenhar os limites da sua cerca.
                  </Typography>
                </Paper>
              </Box>
              <Box
                sx={{
                  position: 'absolute',
                  bottom: 32,
                  left: '50%',
                  transform: 'translateX(-50%)',
                  zIndex: 1000,
                  display: 'flex',
                  gap: 2,
                }}
              >
                <Fab
                  variant="extended"
                  color="error"
                  onClick={handleCancel}
                  sx={{
                    px: 4,
                    fontWeight: 'bold',
                    bgcolor: 'background.paper',
                    color: 'error.main',
                  }}
                >
                  Cancelar
                </Fab>
                <Fab
                  variant="extended"
                  color="primary"
                  onClick={handleSaveGeofence}
                  sx={{ px: 4, fontWeight: 'bold' }}
                >
                  Salvar Cerca
                </Fab>
              </Box>
            </>
          )}
          <MapScale />
          <MapCurrentLocation />
          <MapGeocoder />
        </div>
      </div>
    </div>
  );
};

export default GeofencesPage;
