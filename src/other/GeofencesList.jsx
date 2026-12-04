import { Fragment } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { makeStyles } from 'tss-react/mui';
import { Box, Card, Button, ListItemText } from '@mui/material';
import { useNavigate } from 'react-router-dom';

import { geofencesActions } from '../store';
import CollectionActions from '../settings/components/CollectionActions';
import { useCatchCallback } from '../reactHelper';
import fetchOrThrow from '../common/util/fetchOrThrow';

const useStyles = makeStyles()(() => ({
  list: {
    flexGrow: 1,
    overflow: 'auto',
  },
  icon: {
    width: '25px',
    height: '25px',
    filter: 'brightness(0) invert(1)',
  },
}));

const GeofencesList = ({ onGeofenceSelected }) => {
  const { classes } = useStyles();
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const items = useSelector((state) => state.geofences.items);

  const refreshGeofences = useCatchCallback(async () => {
    const response = await fetchOrThrow('/api/geofences');
    dispatch(geofencesActions.refresh(await response.json()));
  }, [dispatch]);

  return (
    <Box
      sx={{
        p: 2,
        display: 'flex',
        flexDirection: 'column',
        gap: 2,
        flexGrow: 1,
        overflowY: 'auto',
      }}
    >
      <Button
        variant="contained"
        color="primary"
        size="large"
        onClick={() => document.dispatchEvent(new CustomEvent('startGeofenceDraw'))}
        sx={{ borderRadius: 8, mb: 1, py: 1.5, fontWeight: 'bold' }}
      >
        ➕ Criar Nova Cerca
      </Button>
      {Object.values(items).map((item) => (
        <Card
          key={item.id}
          sx={{
            p: 2,
            borderRadius: 4,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            bgcolor: 'background.paper',
            boxShadow: '0 2px 8px rgba(0,0,0,0.05)',
          }}
          onClick={() => onGeofenceSelected(item.id)}
        >
          <ListItemText primary={item.name} secondary={item.description || ''} />
          <CollectionActions
            itemId={item.id}
            editPath="/settings/geofence"
            endpoint="geofences"
            onReload={refreshGeofences}
          />
        </Card>
      ))}
    </Box>
  );
};

export default GeofencesList;
