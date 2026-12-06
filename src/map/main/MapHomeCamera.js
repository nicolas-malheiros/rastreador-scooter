import { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { usePreference } from '../../common/util/preferences';
import { map } from '../core/MapView';
import { toMapCoordinates } from '../core/mapUtil';
import { fitPositions, focusPosition } from './cameraUtil';

// Sem nenhuma posição e sem preferência do servidor: o Brasil inteiro, nunca o mapa-múndi.
const FALLBACK = { latitude: -14.2, longitude: -51.9, zoom: 3.5 };
// Quanto esperar pelas posições depois que os dispositivos carregam.
const POSITIONS_WAIT_MS = 1500;

// Câmera inicial da home: enquadra as scooters do usuário assim que as posições chegam e avisa
// `onReady` (o MainMap só mostra o mapa depois disso, para não piscar o mapa-múndi).
const MapHomeCamera = ({ positions, selectedId, onReady }) => {
  const devicesLoaded = useSelector((state) => state.devices.loaded);

  const defaultLatitude = usePreference('latitude');
  const defaultLongitude = usePreference('longitude');
  const defaultZoom = usePreference('zoom', 0);

  const initializedRef = useRef(false);
  const [waited, setWaited] = useState(false);

  useEffect(() => {
    if (!devicesLoaded) return undefined;
    const timer = setTimeout(() => setWaited(true), POSITIONS_WAIT_MS);
    return () => clearTimeout(timer);
  }, [devicesLoaded]);

  useEffect(() => {
    if (initializedRef.current || !devicesLoaded) return;
    const selected = selectedId && positions.find((item) => item.deviceId === selectedId);
    if (selected) {
      focusPosition(selected, { duration: 0 });
    } else if (positions.length) {
      fitPositions(positions, { duration: 0 });
    } else if (!waited) {
      return;
    } else if (defaultLatitude && defaultLongitude) {
      map.jumpTo({
        center: toMapCoordinates(defaultLongitude, defaultLatitude),
        zoom: defaultZoom || FALLBACK.zoom,
      });
    } else {
      map.jumpTo({
        center: toMapCoordinates(FALLBACK.longitude, FALLBACK.latitude),
        zoom: FALLBACK.zoom,
      });
    }
    initializedRef.current = true;
    onReady?.();
  }, [
    devicesLoaded,
    positions,
    selectedId,
    waited,
    defaultLatitude,
    defaultLongitude,
    defaultZoom,
    onReady,
  ]);

  return null;
};

export default MapHomeCamera;
