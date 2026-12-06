import { useTheme } from '@mui/material/styles';

// Símbolo da marca: monograma "M" branco num quadrado arredondado verde Malveon.
// O mesmo desenho está inline no index.html (Loader antes do React carregar).
const MalveonMark = ({ size = 40, title }) => {
  const { palette } = useTheme();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      style={{ display: 'block', flexShrink: 0 }}
    >
      <rect width="48" height="48" rx="14" fill={palette.primary.main} />
      <path
        d="M13 33V15.5l11 11 11-11V33"
        fill="none"
        stroke={palette.primary.contrastText}
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

export default MalveonMark;
