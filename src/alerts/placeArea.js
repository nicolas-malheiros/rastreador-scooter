// Lugares simples = círculos do Traccar: "CIRCLE (lat lon, raio)" (WKT do Traccar, raio em metros).

export const DEFAULT_RADIUS = 150;
export const MIN_RADIUS = 50;
export const MAX_RADIUS = 2000;

export const parseCircle = (area) => {
  const match = /^\s*CIRCLE\s*\(\s*(-?[\d.]+)\s+(-?[\d.]+)\s*,\s*([\d.]+)\s*\)\s*$/i.exec(
    area || '',
  );
  if (!match) return null;
  return { latitude: Number(match[1]), longitude: Number(match[2]), radius: Number(match[3]) };
};

export const circleArea = ({ latitude, longitude, radius }) =>
  `CIRCLE (${latitude.toFixed(6)} ${longitude.toFixed(6)}, ${Math.round(radius)})`;
