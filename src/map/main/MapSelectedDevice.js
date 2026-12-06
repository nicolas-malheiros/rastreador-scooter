import { useEffect, useRef } from 'react';
import { useSelector } from 'react-redux';
import { map } from '../core/MapView';
import { usePrevious } from '../../reactHelper';
import { focusPosition, followPosition } from './cameraUtil';

// Voa até a scooter selecionada (respeitando o padding do sheet) e a segue enquanto ela se move,
// até o usuário arrastar o mapa. Selecionar de novo (ou "centralizar") volta a seguir.
const MapSelectedDevice = () => {
  const currentTime = useSelector((state) => state.devices.selectTime);
  const currentId = useSelector((state) => state.devices.selectedId);
  const position = useSelector((state) => state.session.positions[currentId]);

  const previousTime = usePrevious(currentTime);
  const previousId = usePrevious(currentId);
  const previousPosition = usePrevious(position);

  const followRef = useRef(true);

  useEffect(() => {
    const onDragStart = (event) => {
      if (event.originalEvent) {
        followRef.current = false;
      }
    };
    map.on('dragstart', onDragStart);
    return () => map.off('dragstart', onDragStart);
  }, []);

  useEffect(() => {
    if (!position) return;
    if (currentId !== previousId || currentTime !== previousTime) {
      followRef.current = true;
      focusPosition(position);
      return;
    }
    if (!followRef.current) return;
    if (!previousPosition) {
      focusPosition(position);
    } else if (
      position.latitude !== previousPosition.latitude ||
      position.longitude !== previousPosition.longitude
    ) {
      followPosition(position);
    }
  }, [currentId, previousId, currentTime, previousTime, position, previousPosition]);

  return null;
};

export default MapSelectedDevice;
