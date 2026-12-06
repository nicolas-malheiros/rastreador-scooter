import { useCallback, useRef, useState } from 'react';
import { focusPosition } from './cameraUtil';

// "Minha localização": pede a posição do aparelho só quando o usuário toca no botão (nada de
// pedido de permissão nem aviso no carregamento) e voa até ela.
const useUserLocation = (onError) => {
  const [location, setLocation] = useState(null);
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  const locate = useCallback(() => {
    if (!navigator.geolocation) {
      onErrorRef.current?.();
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const next = {
          latitude: coords.latitude,
          longitude: coords.longitude,
          accuracy: coords.accuracy,
        };
        setLocation(next);
        focusPosition(next);
      },
      () => onErrorRef.current?.(),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 },
    );
  }, []);

  return [location, locate];
};

export default useUserLocation;
