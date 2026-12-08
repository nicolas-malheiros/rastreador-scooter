import { useCallback, useMemo, useState } from 'react';
import { Box } from '@mui/material';
import { useDispatch, useSelector } from 'react-redux';
import MapView from '../map/core/MapView';
import MapSelectedDevice from '../map/main/MapSelectedDevice';
import MapAccuracy from '../map/main/MapAccuracy';
import MapGeofence from '../map/MapGeofence';
import PoiMap from '../map/main/PoiMap';
import MapPadding from '../map/MapPadding';
import { devicesActions } from '../store';
import MapHomeCamera from '../map/main/MapHomeCamera';
import MapLiveRoutes from '../map/main/MapLiveRoutes';
import MapOverlay from '../map/overlay/MapOverlay';
import MapAvatarMarkers from '../map/markers/MapAvatarMarkers';
import MapHomeControls from '../map/control/MapHomeControls';
import { fitPositions } from '../map/main/cameraUtil';
import { mapIconKey } from '../map/core/preloadImages';
import { getVehicleStatus } from '../common/util/vehicleStatus';
import MapUserLocation from '../map/main/MapUserLocation';
import useUserLocation from '../map/main/useUserLocation';
import useNow from './home/useNow';
import usePersistedState from '../common/util/usePersistedState';

const NO_PADDING = { top: 0, right: 0, bottom: 0, left: 0 };

// Mapa da home: tela cheia, marcadores avatar, câmera inteligente e poucos botões.
// `padding`: área coberta pelo sheet/painel/fileira. `hidden`: mantém só o fundo do tema.
const MainMap = ({ positions, padding = NO_PADDING, hidden, hideControls }) => {
  const dispatch = useDispatch();

  const devices = useSelector((state) => state.devices.items);
  const selectedId = useSelector((state) => state.devices.selectedId);
  const now = useNow();
  const hasPlaces = useSelector((state) =>
    Object.values(state.geofences.items).some((geofence) => !geofence.attributes?.hide),
  );
  const [showPlaces, setShowPlaces] = usePersistedState('mapShowPlaces', true);

  const [cameraReady, setCameraReady] = useState(false);
  const onCameraReady = useCallback(() => setCameraReady(true), []);

  const [locationError, setLocationError] = useState(false);
  const onLocationError = useCallback(() => setLocationError(true), []);
  const [userLocation, locate] = useUserLocation(onLocationError);

  const visiblePositions = useMemo(
    () => positions.filter((position) => devices[position.deviceId]),
    [positions, devices],
  );

  const markers = useMemo(
    () =>
      visiblePositions.map((position) => {
        const device = devices[position.deviceId];
        return {
          deviceId: device.id,
          latitude: position.latitude,
          longitude: position.longitude,
          course: position.course,
          status: getVehicleStatus(device, position, now),
          name: device.name,
          iconKey: mapIconKey(device.category),
          selected: device.id === selectedId,
        };
      }),
    [visiblePositions, devices, selectedId, now],
  );

  const onMarkerClick = useCallback(
    (deviceId) => dispatch(devicesActions.selectId(deviceId)),
    [dispatch],
  );

  const onCenter = useCallback(() => {
    if (selectedId && visiblePositions.some((position) => position.deviceId === selectedId)) {
      // Selecionar de novo muda selectTime: o MapSelectedDevice voa até ela e volta a seguir.
      dispatch(devicesActions.selectId(selectedId));
    } else {
      fitPositions(visiblePositions);
    }
  }, [dispatch, selectedId, visiblePositions]);

  return (
    <Box sx={{ position: 'relative', width: '100%', height: '100%' }}>
      <MapView minimal hidden={hidden || !cameraReady}>
        <MapOverlay />
        {showPlaces && <MapGeofence />}
        <MapAccuracy positions={visiblePositions} />
        <MapLiveRoutes deviceIds={visiblePositions.map((position) => position.deviceId)} />
        <PoiMap />
        <MapAvatarMarkers
          markers={markers}
          showNames={Object.keys(devices).length > 1}
          onClick={onMarkerClick}
        />
        <MapHomeCamera
          positions={visiblePositions}
          selectedId={selectedId}
          onReady={onCameraReady}
        />
        <MapSelectedDevice />
        <MapUserLocation location={userLocation} />
      </MapView>
      <MapPadding {...padding} />
      {!hidden && (
        <MapHomeControls
          bottom={padding.bottom}
          hidden={hideControls}
          onCenter={onCenter}
          canCenter={visiblePositions.length > 0}
          onLocate={locate}
          locationError={locationError}
          onLocationErrorClose={() => setLocationError(false)}
          hasPlaces={hasPlaces}
          showPlaces={showPlaces}
          onTogglePlaces={() => setShowPlaces(!showPlaces)}
        />
      )}
    </Box>
  );
};

export default MainMap;
