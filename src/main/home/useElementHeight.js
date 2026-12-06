import { useEffect, useState } from 'react';

// Altura de um elemento (ou do primeiro filho do elemento, com `firstChild`), atualizada por
// ResizeObserver. Com `firstChild`, também acompanha o filho sendo montado e desmontado.
const useElementHeight = (ref, { enabled = true, firstChild = false } = {}) => {
  const [height, setHeight] = useState(0);

  useEffect(() => {
    const container = ref.current;
    if (!container || !enabled) return undefined;

    let resizeObserver;
    const observe = () => {
      resizeObserver?.disconnect();
      const target = firstChild ? container.firstElementChild : container;
      if (!target) {
        setHeight(0);
        return;
      }
      resizeObserver = new ResizeObserver(() => {
        setHeight(Math.round(target.getBoundingClientRect().height));
      });
      resizeObserver.observe(target);
    };

    const mutationObserver = firstChild ? new MutationObserver(observe) : null;
    mutationObserver?.observe(container, { childList: true });
    observe();

    return () => {
      mutationObserver?.disconnect();
      resizeObserver?.disconnect();
    };
  }, [ref, enabled, firstChild]);

  return enabled ? height : 0;
};

export default useElementHeight;
