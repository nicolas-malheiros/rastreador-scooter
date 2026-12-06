import { useEffect, useState } from 'react';

// Altura de um elemento, atualizada por ResizeObserver (ex.: topo do celular, para o padding).
const useElementHeight = (ref, { enabled = true } = {}) => {
  const [height, setHeight] = useState(0);

  useEffect(() => {
    const element = ref.current;
    if (!element || !enabled) return undefined;
    const observer = new ResizeObserver(() => {
      setHeight(Math.round(element.getBoundingClientRect().height));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, enabled]);

  return enabled ? height : 0;
};

export default useElementHeight;
