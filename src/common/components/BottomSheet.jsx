import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Box, ButtonBase, Paper } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useTranslation } from './LocalizationProvider';

// Bottom sheet com 3 alturas (contrato 3.8 do docs/PLANO-2.0.md):
//
// <BottomSheet snap="peek" | "half" | "full" onSnapChange={(snap) => {}}
//   onHeightChange={(px) => {}} peekContent={<.../>} bottomOffset={56}>
//   {conteúdo rolável}
// </BottomSheet>
//
// - `bottomOffset`: altura da barra de abas. A safe-area inferior é somada aqui dentro.
// - `onHeightChange(px)`: altura visível do sheet (acima da barra), durante o arraste e no
//   encaixe; serve direto como `padding.bottom` do mapa (o mapa termina acima da barra).
// - Arraste por pointer events na alça e no cabeçalho (e no conteúdo fora da altura cheia),
//   com velocidade ("fling") e encaixe. Na altura cheia o conteúdo rola; puxar para baixo com o
//   conteúdo no topo devolve o gesto ao sheet. O sheet não é filho do canvas do mapa, então o
//   mapa nunca recebe esses eventos e continua arrastável acima do sheet.

export const SNAPS = ['peek', 'half', 'full'];
export const PEEK_HEIGHT = 132;

const HALF_RATIO = 0.48;
const FULL_RATIO = 0.92;
const DRAG_SLOP = 6; // px antes de um toque virar arraste
const FLING_VELOCITY = 0.5; // px/ms
const PROJECTION_MS = 150;
const RUBBER_BAND = 0.35;
const SAMPLE_WINDOW_MS = 100;
const ANIMATION_MS = 300;
const EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

// Mede as safe-areas em px (env() só existe no CSS).
const readSafeArea = () => {
  const probe = document.createElement('div');
  probe.style.cssText =
    'position:fixed;visibility:hidden;pointer-events:none;' +
    'padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)';
  document.body.appendChild(probe);
  const style = window.getComputedStyle(probe);
  const result = {
    top: parseFloat(style.paddingTop) || 0,
    bottom: parseFloat(style.paddingBottom) || 0,
  };
  document.body.removeChild(probe);
  return result;
};

const useViewport = () => {
  const read = () => ({ height: window.innerHeight, safeArea: readSafeArea() });
  const [viewport, setViewport] = useState(read);
  useEffect(() => {
    const handleResize = () => setViewport(read());
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, []);
  return viewport;
};

export const computeSnapHeights = (viewportHeight, bottomOffset, safeArea, peekHeight) => {
  const available = Math.max(viewportHeight - bottomOffset - safeArea.bottom, PEEK_HEIGHT);
  const full = Math.max(
    Math.min(Math.round(available * FULL_RATIO), available - safeArea.top - 8),
    PEEK_HEIGHT,
  );
  const peek = clamp(
    Math.round(Math.max(peekHeight || 0, PEEK_HEIGHT)),
    64,
    Math.round(full * 0.45),
  );
  const half = clamp(Math.round(available * HALF_RATIO), peek + 48, full);
  return { peek, half, full };
};

// Compatível com a Fase 0: altura (px) de um encaixe, sem medir o cabeçalho nem a safe-area.
export const snapHeight = (snap, viewportHeight, bottomOffset = 0) =>
  computeSnapHeights(viewportHeight, bottomOffset, { top: 0, bottom: 0 })[snap] ??
  computeSnapHeights(viewportHeight, bottomOffset, { top: 0, bottom: 0 }).half;

const BottomSheet = ({
  snap = 'half',
  onSnapChange,
  onHeightChange,
  peekContent,
  bottomOffset = 0,
  ariaLabel,
  children,
}) => {
  const theme = useTheme();
  const { malveon } = theme;
  const t = useTranslation();
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const viewport = useViewport();

  const paperRef = useRef(null);
  const headerRef = useRef(null);
  const contentRef = useRef(null);

  const [peekHeight, setPeekHeight] = useState(PEEK_HEIGHT);
  const heights = computeSnapHeights(viewport.height, bottomOffset, viewport.safeArea, peekHeight);
  const heightsRef = useRef(heights);
  heightsRef.current = heights;

  const heightRef = useRef(0); // altura visível aplicada agora
  const dragRef = useRef(null);
  const suppressClickRef = useRef(false);
  const mountedRef = useRef(false);
  const [dragging, setDragging] = useState(false);

  const snapRef = useRef(snap);
  snapRef.current = snap;
  const callbacksRef = useRef({ onSnapChange, onHeightChange });
  callbacksRef.current = { onSnapChange, onHeightChange };

  // Altura do cabeçalho (alça + peekContent) define a altura recolhida.
  useLayoutEffect(() => {
    const element = headerRef.current;
    if (!element) return undefined;
    const measure = () => setPeekHeight(element.offsetHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Relata a altura no máximo uma vez por quadro.
  const frameRef = useRef(0);
  const reportedRef = useRef(null);
  const reportHeight = useCallback((height) => {
    heightRef.current = height;
    if (frameRef.current) return;
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = 0;
      const value = Math.round(heightRef.current);
      if (value !== reportedRef.current) {
        reportedRef.current = value;
        callbacksRef.current.onHeightChange?.(value);
      }
    });
  }, []);

  // Ao montar (e remontar no StrictMode), relata a altura atual; ao desmontar, relata 0.
  useEffect(() => {
    reportHeight(heightRef.current);
    return () => {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
      reportedRef.current = null;
      callbacksRef.current.onHeightChange?.(0);
    };
  }, [reportHeight]);

  const applyHeight = useCallback(
    (height, animate) => {
      const paper = paperRef.current;
      if (!paper) return;
      const { full } = heightsRef.current;
      paper.style.transition =
        animate && !reducedMotion ? `transform ${ANIMATION_MS}ms ${EASING}` : 'none';
      paper.style.transform = `translate3d(0, ${full - height}px, 0)`;
      reportHeight(height);
    },
    [reducedMotion, reportHeight],
  );

  // Segue o `snap` controlado (e mudanças de viewport). Na montagem, sobe a partir de baixo.
  const { peek: peekSnap, half: halfSnap, full: fullSnap } = heights;
  useLayoutEffect(() => {
    if (dragRef.current?.active) return;
    const targets = { peek: peekSnap, half: halfSnap, full: fullSnap };
    const target = targets[snap] ?? halfSnap;
    if (!mountedRef.current) {
      mountedRef.current = true;
      applyHeight(0, false);
      paperRef.current?.getBoundingClientRect(); // força o layout antes da animação
    }
    applyHeight(target, true);
  }, [snap, peekSnap, halfSnap, fullSnap, applyHeight]);

  const requestSnap = useCallback(
    (target) => {
      applyHeight(heightsRef.current[target], true);
      if (target !== snapRef.current) callbacksRef.current.onSnapChange?.(target);
    },
    [applyHeight],
  );

  // Altura realmente visível (pode estar no meio de uma animação).
  const visibleHeight = () => {
    const paper = paperRef.current;
    if (!paper?.parentElement) return heightRef.current;
    return paper.parentElement.getBoundingClientRect().bottom - paper.getBoundingClientRect().top;
  };

  // ---- Núcleo do arraste (usado por pointer events e pelo repasse de toque do conteúdo) ----

  const beginDrag = (y, extra = {}) => {
    dragRef.current = {
      startY: y,
      startHeight: heightRef.current,
      samples: [{ t: performance.now(), y }],
      active: false,
      ...extra,
    };
  };

  const moveDrag = (y) => {
    const drag = dragRef.current;
    if (!drag) return false;
    const delta = drag.startY - y; // para cima = positivo
    if (!drag.active) {
      if (Math.abs(delta) < DRAG_SLOP) return false;
      drag.active = true;
      drag.startHeight = visibleHeight();
      setDragging(true);
    }
    const { peek, full } = heightsRef.current;
    let height = drag.startHeight + (drag.startY - y);
    if (height > full) height = full + (height - full) * RUBBER_BAND;
    if (height < peek) height = peek - (peek - height) * RUBBER_BAND;
    applyHeight(Math.max(height, 0), false);
    const now = performance.now();
    drag.samples.push({ t: now, y });
    while (drag.samples.length > 2 && now - drag.samples[0].t > SAMPLE_WINDOW_MS) {
      drag.samples.shift();
    }
    return true;
  };

  const endDrag = (cancelled = false) => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag?.active) return false;
    setDragging(false);
    suppressClickRef.current = true;
    setTimeout(() => {
      suppressClickRef.current = false;
    }, 0);

    const current = heightsRef.current;
    const height = heightRef.current;
    const first = drag.samples[0];
    const last = drag.samples[drag.samples.length - 1];
    const elapsed = last.t - first.t;
    // px/ms, positivo = para cima
    const velocity = !cancelled && elapsed > 0 ? (first.y - last.y) / elapsed : 0;
    const ordered = SNAPS.map((name) => ({ name, value: current[name] }));

    let target;
    if (Math.abs(velocity) > FLING_VELOCITY) {
      target =
        velocity > 0
          ? ordered.find((it) => it.value > height + 1) || ordered[ordered.length - 1]
          : [...ordered].reverse().find((it) => it.value < height - 1) || ordered[0];
    } else {
      const projected = height + velocity * PROJECTION_MS;
      target = ordered.reduce((best, it) =>
        Math.abs(it.value - projected) < Math.abs(best.value - projected) ? it : best,
      );
    }
    requestSnap(target.name);
    return true;
  };

  // ---- Pointer events (mouse, caneta e toque fora da área rolável) ----

  const isScrollableContent = (event) =>
    snapRef.current === 'full' && contentRef.current?.contains(event.target);

  const handlePointerDown = (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    // Na altura cheia, o toque no conteúdo rola; o repasse ao sheet é feito por touch events.
    if (isScrollableContent(event)) return;
    beginDrag(event.clientY, { pointerId: event.pointerId });
  };

  const handlePointerMove = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const wasActive = drag.active;
    if (moveDrag(event.clientY) && !wasActive) {
      // Mantém o gesto mesmo que o dedo saia do sheet por cima do mapa.
      try {
        paperRef.current?.setPointerCapture?.(event.pointerId);
      } catch {
        // ponteiro já encerrado: segue sem captura
      }
    }
  };

  const handlePointerUp = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (paperRef.current?.hasPointerCapture?.(event.pointerId)) {
      paperRef.current.releasePointerCapture(event.pointerId);
    }
    endDrag(event.type === 'pointercancel');
  };

  // Não deixa um arraste terminar como clique num botão do cabeçalho.
  const handleClickCapture = (event) => {
    if (suppressClickRef.current) {
      event.preventDefault();
      event.stopPropagation();
    }
  };

  // ---- Repasse do conteúdo rolável (altura cheia, toque): topo + puxar para baixo = arrasta ----

  const dragApiRef = useRef(null);
  dragApiRef.current = { beginDrag, moveDrag, endDrag };

  useEffect(() => {
    const content = contentRef.current;
    if (!content) return undefined;
    const api = () => dragApiRef.current;
    let touch = null;

    const handleTouchStart = (event) => {
      if (snapRef.current !== 'full' || event.touches.length !== 1) {
        touch = null;
        return;
      }
      touch = { y: event.touches[0].clientY, dragging: false };
    };
    const handleTouchMove = (event) => {
      if (!touch) return;
      const y = event.touches[0].clientY;
      if (!touch.dragging) {
        const pullingDown = y - touch.y > DRAG_SLOP;
        if (pullingDown && content.scrollTop <= 0) {
          touch.dragging = true;
          api().beginDrag(touch.y, { pointerId: 'touch' });
        } else if (Math.abs(y - touch.y) > DRAG_SLOP) {
          touch = null; // rolagem normal do conteúdo
          return;
        } else {
          return;
        }
      }
      event.preventDefault();
      api().moveDrag(y);
    };
    const handleTouchEnd = (event) => {
      if (touch?.dragging) api().endDrag(event.type === 'touchcancel');
      touch = null;
    };

    content.addEventListener('touchstart', handleTouchStart, { passive: true });
    content.addEventListener('touchmove', handleTouchMove, { passive: false });
    content.addEventListener('touchend', handleTouchEnd);
    content.addEventListener('touchcancel', handleTouchEnd);
    return () => {
      content.removeEventListener('touchstart', handleTouchStart);
      content.removeEventListener('touchmove', handleTouchMove);
      content.removeEventListener('touchend', handleTouchEnd);
      content.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, []);

  // ---- Alça: clique alterna, teclado navega entre as alturas ----

  const index = SNAPS.indexOf(snap);
  const handleToggle = () => {
    if (snap === 'peek') requestSnap('half');
    else if (snap === 'half') requestSnap('full');
    else requestSnap('half');
  };

  const handleKeyDown = (event) => {
    let target = null;
    if (event.key === 'ArrowUp') target = SNAPS[Math.min(index + 1, SNAPS.length - 1)];
    else if (event.key === 'ArrowDown') target = SNAPS[Math.max(index - 1, 0)];
    else if (event.key === 'Home') target = 'peek';
    else if (event.key === 'End') target = 'full';
    if (target) {
      event.preventDefault();
      requestSnap(target);
    }
  };

  const scrollable = snap === 'full' && !dragging;
  const handleLabels = {
    peek: t('sheetHandleExpand'),
    half: t('sheetHandleExpandFull'),
    full: t('sheetHandleCollapse'),
  };

  return (
    <Box
      sx={{
        position: 'fixed',
        left: 0,
        right: 0,
        top: 0,
        bottom: `calc(${bottomOffset}px + env(safe-area-inset-bottom, 0px))`,
        overflow: 'hidden',
        pointerEvents: 'none',
        zIndex: 1050,
      }}
    >
      <Paper
        ref={paperRef}
        elevation={0}
        role="region"
        aria-label={ariaLabel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onClickCapture={handleClickCapture}
        sx={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          mx: 'auto',
          maxWidth: 640,
          height: heights.full,
          pointerEvents: 'auto',
          display: 'flex',
          flexDirection: 'column',
          borderTopLeftRadius: malveon.radius.sheet,
          borderTopRightRadius: malveon.radius.sheet,
          borderBottomLeftRadius: 0,
          borderBottomRightRadius: 0,
          boxShadow: malveon.shadow.lg,
          backgroundImage: 'none',
          willChange: 'transform',
          userSelect: dragging ? 'none' : undefined,
        }}
      >
        <Box ref={headerRef} sx={{ flexShrink: 0, touchAction: 'none' }}>
          <ButtonBase
            onClick={handleToggle}
            onKeyDown={handleKeyDown}
            focusRipple
            aria-label={handleLabels[snap]}
            aria-expanded={snap === 'full'}
            sx={{
              width: '100%',
              height: 24,
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              cursor: dragging ? 'grabbing' : 'grab',
              borderTopLeftRadius: malveon.radius.sheet,
              borderTopRightRadius: malveon.radius.sheet,
              '&.Mui-focusVisible': {
                outline: `2px solid ${theme.palette.primary.main}`,
                outlineOffset: -2,
              },
            }}
          >
            <Box sx={{ width: 40, height: 5, borderRadius: 3, backgroundColor: 'divider' }} />
          </ButtonBase>
          {peekContent}
        </Box>
        <Box
          ref={contentRef}
          sx={{
            flexGrow: 1,
            minHeight: 0,
            overflowY: scrollable ? 'auto' : 'hidden',
            overscrollBehavior: 'contain',
            touchAction: scrollable ? 'pan-y' : 'none',
            WebkitOverflowScrolling: 'touch',
          }}
        >
          {children}
        </Box>
      </Paper>
    </Box>
  );
};

export default BottomSheet;
