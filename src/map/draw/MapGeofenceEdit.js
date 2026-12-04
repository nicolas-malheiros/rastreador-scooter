import '@mapbox/mapbox-gl-draw/dist/mapbox-gl-draw.css';
import * as maplibregl from 'maplibre-gl';
import MapboxDraw from '@mapbox/mapbox-gl-draw';
import { useEffect, useMemo } from 'react';

import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '@mui/material/styles';
import { map } from '../core/MapView';
import { findFonts, geofenceToFeature, geometryToArea } from '../core/mapUtil';
import { errorsActions, geofencesActions } from '../../store';
import { useCatchCallback } from '../../reactHelper';
import drawTheme from './theme';
import { useTranslation } from '../../common/components/LocalizationProvider';
import fetchOrThrow from '../../common/util/fetchOrThrow';

MapboxDraw.constants.classes.CONTROL_BASE = 'maplibregl-ctrl';
MapboxDraw.constants.classes.CONTROL_PREFIX = 'maplibregl-ctrl-';
MapboxDraw.constants.classes.CONTROL_GROUP = 'maplibregl-ctrl-group';

const MapGeofenceEdit = ({ selectedGeofenceId }) => {
  const theme = useTheme();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const t = useTranslation();

  const draw = useMemo(
    () =>
      new MapboxDraw({
        displayControlsDefault: false,
        controls: {},
        userProperties: true,
        styles: [
          ...drawTheme,
          {
            id: 'gl-draw-title',
            type: 'symbol',
            filter: ['all'],
            layout: {
              'text-field': '{user_name}',
              'text-font': findFonts(map),
              'text-size': 12,
            },
            paint: {
              'text-halo-color': 'white',
              'text-halo-width': 1,
            },
          },
        ],
      }),
    [],
  );

  const geofences = useSelector((state) => state.geofences.items);

  const refreshGeofences = useCatchCallback(async () => {
    const response = await fetchOrThrow('/api/geofences');
    dispatch(geofencesActions.refresh(await response.json()));
  }, [dispatch]);

  useEffect(() => {
    const startDraw = () => {
      // MapboxDraw default is polygon, circle is not natively supported easily without plugins
      draw.changeMode('draw_polygon');
    };
    document.addEventListener('startGeofenceDraw', startDraw);
    return () => document.removeEventListener('startGeofenceDraw', startDraw);
  }, [draw]);

  useEffect(() => {
    const handleRequestSave = (e) => {
      draw.changeMode('simple_select');
      const name = e.detail;

      setTimeout(() => {
        const features = draw.getAll().features;
        const newFeature = features.find(
          (f) => !Object.values(geofences).some((g) => g.id === f.id),
        );

        if (
          newFeature &&
          newFeature.geometry &&
          newFeature.geometry.type === 'Polygon' &&
          newFeature.geometry.coordinates[0].length >= 4
        ) {
          document.dispatchEvent(
            new CustomEvent('geofenceDataReady', {
              detail: { id: newFeature.id, area: geometryToArea(newFeature.geometry), name },
            }),
          );
        } else {
          document.dispatchEvent(new CustomEvent('geofenceDataReady', { detail: null }));
        }
      }, 100);
    };

    const handleCancel = () => {
      draw.changeMode('simple_select');
      const features = draw.getAll().features;
      const newFeature = features.find((f) => !Object.values(geofences).some((g) => g.id === f.id));
      if (newFeature) {
        draw.delete(newFeature.id);
      }
    };

    document.addEventListener('requestSaveGeofence', handleRequestSave);
    document.addEventListener('cancelGeofenceDraw', handleCancel);
    return () => {
      document.removeEventListener('requestSaveGeofence', handleRequestSave);
      document.removeEventListener('cancelGeofenceDraw', handleCancel);
    };
  }, [draw, geofences]);

  useEffect(() => {
    refreshGeofences();

    map.addControl(draw, theme.direction === 'rtl' ? 'top-right' : 'top-left');
    return () => map.removeControl(draw);
  }, [refreshGeofences, draw, theme.direction]);

  useEffect(() => {
    const listener = async (event) => {
      const feature = event.features[0];
      document.dispatchEvent(
        new CustomEvent('geofenceDrawn', {
          detail: { id: feature.id, area: geometryToArea(feature.geometry) },
        }),
      );
    };

    map.on('draw.create', listener);
    return () => map.off('draw.create', listener);
  }, [dispatch, navigate, draw, t]);

  useEffect(() => {
    const handleClear = (e) => {
      if (e.detail) draw.delete(e.detail);
    };
    document.addEventListener('clearDraw', handleClear);
    return () => document.removeEventListener('clearDraw', handleClear);
  }, [draw]);

  useEffect(() => {
    const listener = async (event) => {
      const feature = event.features[0];
      try {
        await fetchOrThrow(`/api/geofences/${feature.id}`, { method: 'DELETE' });
        refreshGeofences();
      } catch (error) {
        dispatch(errorsActions.push(error.message));
      }
    };

    map.on('draw.delete', listener);
    return () => map.off('draw.delete', listener);
  }, [dispatch, refreshGeofences]);

  useEffect(() => {
    const listener = async (event) => {
      const feature = event.features[0];
      const item = Object.values(geofences).find((i) => i.id === feature.id);
      if (item) {
        const updatedItem = { ...item, area: geometryToArea(feature.geometry) };
        try {
          await fetchOrThrow(`/api/geofences/${feature.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updatedItem),
          });
          refreshGeofences();
        } catch (error) {
          dispatch(errorsActions.push(error.message));
        }
      }
    };

    map.on('draw.update', listener);
    return () => map.off('draw.update', listener);
  }, [dispatch, geofences, refreshGeofences]);

  useEffect(() => {
    draw.deleteAll();
    Object.values(geofences).forEach((geofence) => {
      draw.add(geofenceToFeature(theme, geofence));
    });
  }, [geofences, draw, theme]);

  useEffect(() => {
    if (selectedGeofenceId) {
      const feature = draw.get(selectedGeofenceId);
      let { coordinates } = feature.geometry;
      if (Array.isArray(coordinates[0][0])) {
        [coordinates] = coordinates;
      }
      const bounds = coordinates.reduce(
        (bounds, coordinate) => bounds.extend(coordinate),
        new maplibregl.LngLatBounds(coordinates[0], coordinates[1]),
      );
      const canvas = map.getCanvas();
      map.fitBounds(bounds, { padding: Math.min(canvas.width, canvas.height) * 0.1 });
    }
  }, [selectedGeofenceId, draw]);

  return null;
};

export default MapGeofenceEdit;
