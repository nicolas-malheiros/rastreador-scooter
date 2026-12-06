// Imagens dos marcadores avatar da home, desenhadas em canvas sob demanda.
//
// Os ids carregam tudo o que muda o desenho (ícone, status, seleção, modo claro/escuro), então
// uma troca de tema só pede imagens novas. São registradas pelo resolvedor de imagens do MapView, o que
// também as recria depois de cada `setStyle` (que apaga as imagens do mapa).
import { mapIcons } from '../core/preloadImages';

export const AVATAR_SIZE = 52;
export const AVATAR_SIZE_SELECTED = 64;
const RING = 3;
const RING_SELECTED = 5;
const BORDER = 2;
// Margem em volta do círculo para a sombra não ser cortada.
const SHADOW_PAD = 8;

const AVATAR_PREFIX = 'avatar:';
const ARROW_PREFIX = 'avatar-arrow:';
const PILL_PREFIX = 'avatar-pill:';

// Tokens do tema atual, por modo. Preenchido pelo componente (setAvatarPalette).
const palettes = {};

export const setAvatarPalette = (malveon) => {
  palettes[malveon.mode] = {
    status: malveon.status,
    fill: malveon.surface.elevated,
    icon: malveon.surface.textPrimary,
    border: malveon.surfaces.light.paper,
    pill: malveon.surface.paper,
    pillBorder: malveon.surface.border,
  };
};

export const avatarImageId = (iconKey, status, selected, mode) =>
  `${AVATAR_PREFIX}${iconKey}:${status}:${selected ? 's' : 'n'}:${mode}`;

export const arrowImageId = (status, mode) => `${ARROW_PREFIX}${status}:${mode}`;

export const pillImageId = (mode) => `${PILL_PREFIX}${mode}`;

// Distância (px lógicos) do centro do avatar até a borda externa, para posicionar seta e pílula.
export const avatarRadius = (selected) => (selected ? AVATAR_SIZE_SELECTED : AVATAR_SIZE) / 2;

const iconPromises = {};
const iconImages = {};

const loadIcon = (iconKey) => {
  if (!iconPromises[iconKey]) {
    iconPromises[iconKey] = new Promise((resolve) => {
      const image = new Image();
      image.onload = () => {
        iconImages[iconKey] = image;
        resolve();
      };
      image.onerror = () => resolve();
      image.src = mapIcons[iconKey] || mapIcons.default;
    });
  }
  return iconPromises[iconKey];
};

// O desenho é síncrono, então os ícones precisam estar carregados antes de os marcadores irem
// para o mapa.
export const preloadAvatarIcons = (iconKeys) => Promise.all(iconKeys.map(loadIcon));

export const avatarIconsLoaded = (iconKeys) => iconKeys.every((key) => iconImages[key]);

const createCanvas = (width, height) => {
  const ratio = window.devicePixelRatio || 1;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width * ratio);
  canvas.height = Math.ceil(height * ratio);
  const context = canvas.getContext('2d');
  context.scale(ratio, ratio);
  return { canvas, context, ratio };
};

const circle = (context, x, y, radius, color) => {
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fillStyle = color;
  context.fill();
};

const tintedIcon = (icon, size, color) => {
  const { canvas, context } = createCanvas(size, size);
  context.drawImage(icon, 0, 0, size, size);
  context.globalCompositeOperation = 'source-in';
  context.fillStyle = color;
  context.fillRect(0, 0, size, size);
  return canvas;
};

const drawAvatar = (icon, status, selected, palette) => {
  const size = selected ? AVATAR_SIZE_SELECTED : AVATAR_SIZE;
  const ring = selected ? RING_SELECTED : RING;
  const full = size + SHADOW_PAD * 2;
  const { canvas, context, ratio } = createCanvas(full, full);
  const center = full / 2;
  const radius = size / 2;

  context.save();
  context.shadowColor = 'rgba(15, 17, 21, 0.30)';
  context.shadowBlur = 8;
  context.shadowOffsetY = 2;
  circle(context, center, center, radius, palette.border);
  context.restore();

  circle(
    context,
    center,
    center,
    radius - BORDER,
    palette.status[status] || palette.status.offline,
  );
  const inner = radius - BORDER - ring;
  circle(context, center, center, inner, palette.fill);

  if (icon) {
    const iconSize = inner * 2 * 0.64;
    context.drawImage(
      tintedIcon(icon, iconSize, palette.icon),
      center - iconSize / 2,
      center - iconSize / 2,
      iconSize,
      iconSize,
    );
  }

  return { image: context.getImageData(0, 0, canvas.width, canvas.height), ratio };
};

const drawArrow = (status, palette) => {
  const size = 16;
  const { canvas, context, ratio } = createCanvas(size, size);
  context.beginPath();
  context.moveTo(size / 2, 1.5);
  context.lineTo(size - 2.5, size - 3);
  context.lineTo(size / 2, size - 5.5);
  context.lineTo(2.5, size - 3);
  context.closePath();
  context.lineJoin = 'round';
  context.lineWidth = 2;
  context.strokeStyle = palette.border;
  context.stroke();
  context.fillStyle = palette.status[status] || palette.status.moving;
  context.fill();
  return { image: context.getImageData(0, 0, canvas.width, canvas.height), ratio };
};

// Pílula esticável (icon-text-fit) para o nome embaixo do avatar.
const PILL = 24;
const drawPill = (palette) => {
  const { canvas, context, ratio } = createCanvas(PILL, PILL);
  const radius = PILL / 2 - 1;
  context.beginPath();
  context.roundRect(1, 1, PILL - 2, PILL - 2, radius);
  context.fillStyle = palette.pill;
  context.fill();
  context.lineWidth = 1;
  context.strokeStyle = palette.pillBorder;
  context.stroke();
  const stretchStart = Math.round((PILL / 2 - 1) * ratio);
  const stretchEnd = Math.round((PILL / 2 + 1) * ratio);
  return {
    image: context.getImageData(0, 0, canvas.width, canvas.height),
    ratio,
    options: {
      stretchX: [[stretchStart, stretchEnd]],
      stretchY: [[stretchStart, stretchEnd]],
      content: [stretchStart, stretchStart, stretchEnd, stretchEnd],
    },
  };
};

const addImage = (map, id, { image, ratio, options }) => {
  if (!map.hasImage(id)) {
    map.addImage(id, image, { pixelRatio: ratio, ...options });
  }
};

// Resolvedor de imagens ausentes para os ids deste módulo. Retorna true se tratou o id.
export const provideAvatarImage = (map, id) => {
  if (id.startsWith(AVATAR_PREFIX)) {
    const [iconKey, status, selected, mode] = id.slice(AVATAR_PREFIX.length).split(':');
    const palette = palettes[mode];
    if (!palette) return false;
    addImage(map, id, drawAvatar(iconImages[iconKey], status, selected === 's', palette));
    return true;
  }
  if (id.startsWith(ARROW_PREFIX)) {
    const [status, mode] = id.slice(ARROW_PREFIX.length).split(':');
    const palette = palettes[mode];
    if (!palette) return false;
    addImage(map, id, drawArrow(status, palette));
    return true;
  }
  if (id.startsWith(PILL_PREFIX)) {
    const palette = palettes[id.slice(PILL_PREFIX.length)];
    if (!palette) return false;
    addImage(map, id, drawPill(palette));
    return true;
  }
  return false;
};
