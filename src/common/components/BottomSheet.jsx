import { useEffect, useState } from 'react';
import { Box, ButtonBase, Paper } from '@mui/material';
import { useTheme } from '@mui/material/styles';

// Contrato 3.8 do docs/PLANO-2.0.md. Implementação mínima da Fase 0 (sem arraste);
// o dev-mobile completa com gestos, teclado e prefers-reduced-motion.
//
// <BottomSheet snap="peek" | "half" | "full" onSnapChange={(snap) => {}}
//   onHeightChange={(px) => {}} peekContent={<.../>} bottomOffset={56}>
//   {conteúdo rolável}
// </BottomSheet>

export const SNAPS = ['peek', 'half', 'full'];
export const PEEK_HEIGHT = 132;
const snapRatios = { half: 0.48, full: 0.92 };

export const snapHeight = (snap, viewportHeight, bottomOffset = 0) => {
  if (snap === 'peek') return PEEK_HEIGHT;
  const available = Math.max(viewportHeight - bottomOffset, PEEK_HEIGHT);
  return Math.max(Math.round(available * (snapRatios[snap] ?? snapRatios.half)), PEEK_HEIGHT);
};

const useViewportHeight = () => {
  const [height, setHeight] = useState(() => window.innerHeight);
  useEffect(() => {
    const handleResize = () => setHeight(window.innerHeight);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);
  return height;
};

const BottomSheet = ({
  snap = 'half',
  onSnapChange,
  onHeightChange,
  peekContent,
  bottomOffset = 0,
  children,
}) => {
  const { malveon } = useTheme();
  const viewportHeight = useViewportHeight();
  const height = snapHeight(snap, viewportHeight, bottomOffset);

  useEffect(() => {
    onHeightChange?.(height);
  }, [height, onHeightChange]);

  const nextSnap = SNAPS[(SNAPS.indexOf(snap) + 1) % SNAPS.length];

  return (
    <Paper
      elevation={0}
      sx={{
        position: 'fixed',
        left: 0,
        right: 0,
        bottom: `calc(${bottomOffset}px + env(safe-area-inset-bottom, 0px))`,
        height,
        zIndex: 3,
        display: 'flex',
        flexDirection: 'column',
        borderTopLeftRadius: malveon.radius.sheet,
        borderTopRightRadius: malveon.radius.sheet,
        boxShadow: malveon.shadow.lg,
        transition: 'height 240ms ease',
        overflow: 'hidden',
        '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
      }}
    >
      <ButtonBase
        onClick={() => onSnapChange?.(nextSnap)}
        aria-label={snap}
        sx={{ width: '100%', minHeight: 28, pt: 1, flexShrink: 0, justifyContent: 'center' }}
      >
        <Box sx={{ width: 40, height: 5, borderRadius: 3, backgroundColor: 'divider' }} />
      </ButtonBase>
      {peekContent && <Box sx={{ flexShrink: 0 }}>{peekContent}</Box>}
      <Box sx={{ flexGrow: 1, minHeight: 0, overflowY: snap === 'full' ? 'auto' : 'hidden' }}>
        {children}
      </Box>
    </Paper>
  );
};

export default BottomSheet;
