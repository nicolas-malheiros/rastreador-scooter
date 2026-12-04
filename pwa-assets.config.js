import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

// Generates favicon.ico, pwa-*.png, maskable and apple-touch icons from public/logo.svg.
// Run with: npm run generate-pwa-assets
const brand = { r: 16, g: 185, b: 129, alpha: 1 }; // #10b981

export default defineConfig({
  headLinkOptions: {
    preset: '2023',
  },
  preset: {
    ...minimal2023Preset,
    transparent: {
      ...minimal2023Preset.transparent,
      padding: 0.05,
    },
    // Full-bleed brand background; the "M" stays well inside the 80% safe zone.
    maskable: {
      ...minimal2023Preset.maskable,
      padding: 0.2,
      resizeOptions: { background: brand },
    },
    // iOS fills transparency with black, so use the brand color as background.
    apple: {
      ...minimal2023Preset.apple,
      padding: 0.15,
      resizeOptions: { background: brand },
    },
  },
  images: ['public/logo.svg'],
});
