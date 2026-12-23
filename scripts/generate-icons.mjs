/**
 * T1.2.11: generate app icon, Android adaptive icon (+ monochrome) and splash images from the
 * brand logo (`assets/images/rks-logo.png`, a copy of `RKS Logo 1024.png`).
 *
 * Run: npm run generate:icons   (re-run when the logo changes, e.g. when the vector logo arrives, B08)
 */
import Jimp from 'jimp-compact';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'assets/images/rks-logo.png');
const out = (name) => path.join(root, 'assets/images', name);

const SIZE = 1024;
const WHITE = 0xffffffff;

/** "Colour to alpha" against white: removes the white background, keeps anti-aliased edges. */
function whiteToAlpha(img) {
  img.scan(0, 0, img.bitmap.width, img.bitmap.height, function (_x, _y, i) {
    const d = this.bitmap.data;
    const a = Math.max(255 - d[i], 255 - d[i + 1], 255 - d[i + 2]) / 255;
    if (a <= 0.02) {
      d[i + 3] = 0;
      return;
    }
    for (let c = 0; c < 3; c++) d[i + c] = Math.round(255 - (255 - d[i + c]) / a);
    d[i + 3] = Math.round(a * 255);
  });
  return img;
}

/** Crop to the non-transparent content. */
function trim(img) {
  const { width, height, data } = img.bitmap;
  let minX = width,
    minY = height,
    maxX = 0,
    maxY = 0;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (data[(y * width + x) * 4 + 3] > 8) {
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
  return img.crop(minX, minY, maxX - minX + 1, maxY - minY + 1);
}

/** Place `logo` centred on a SIZE×SIZE canvas, scaled so its longer side is `fraction` of the canvas. */
function placed(logo, fraction, background = 0x00000000) {
  const target = Math.round(SIZE * fraction);
  const copy = logo.clone();
  if (copy.bitmap.width >= copy.bitmap.height) copy.resize(target, Jimp.AUTO, Jimp.RESIZE_BICUBIC);
  else copy.resize(Jimp.AUTO, target, Jimp.RESIZE_BICUBIC);
  const canvas = new Jimp(SIZE, SIZE, background);
  canvas.composite(
    copy,
    Math.round((SIZE - copy.bitmap.width) / 2),
    Math.round((SIZE - copy.bitmap.height) / 2),
  );
  return canvas;
}

/** Rounded rectangle mask (for the dark-splash white plate). */
function roundedPlate(width, height, r, color) {
  const plate = new Jimp(width, height, color);
  plate.scan(0, 0, width, height, function (x, y, i) {
    const dx = x < r ? r - x : x >= width - r ? x - (width - r - 1) : 0;
    const dy = y < r ? r - y : y >= height - r ? y - (height - r - 1) : 0;
    if (dx * dx + dy * dy > r * r) this.bitmap.data[i + 3] = 0;
  });
  return plate;
}

const logo = trim(whiteToAlpha(await Jimp.read(src)));

// iOS / generic icon: opaque white square, logo at 80% width (iOS applies its own corner mask).
// The App Store rejects icons with an alpha channel, so write RGB (colour type 2). Don't use
// `.rgba(false)`: it makes jimp read the RGBA pixels as RGB, which produces a garbled image.
await placed(logo, 0.8, WHITE).colorType(2).writeAsync(out('icon.png'));

// Android adaptive foreground: the logo's bounding box must fit inside the 66% safe-zone circle
// (launchers crop to circles/squircles); 0.5 keeps the wide wordmark's corners inside it.
await placed(logo, 0.5).writeAsync(out('adaptive-icon.png'));

// Android 13+ themed (monochrome) icon: same silhouette, single colour.
const mono = placed(logo, 0.5);
mono.scan(0, 0, SIZE, SIZE, function (_x, _y, i) {
  const d = this.bitmap.data;
  d[i] = d[i + 1] = d[i + 2] = 0;
});
await mono.writeAsync(out('adaptive-icon-monochrome.png'));

// Splash (light): transparent logo on the warm-white background set in app.config.ts.
await placed(logo, 0.9).writeAsync(out('splash-icon.png'));

// Splash (dark): the navy logo is unreadable on the dark ground, so put it on a white plate
// (same treatment as the in-app <Logo /> until the white logo arrives, B08).
const plate = roundedPlate(SIZE, SIZE, 160, WHITE);
plate.composite(placed(logo, 0.78), 0, 0);
await plate.writeAsync(out('splash-icon-dark.png'));

console.log(
  'Generated icon.png, adaptive-icon.png, adaptive-icon-monochrome.png, splash-icon.png, splash-icon-dark.png',
);
