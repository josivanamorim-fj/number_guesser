/**
 * Gera os ícones PWA a partir de icons/icon-source.svg.
 * Uso: `npm run icons`
 *
 * Sai com código != 0 em qualquer falha — útil para CI futuro.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import sharp from 'sharp';

const __dirname = dirname(fileURLToPath(import.meta.url));
const sourcePath = resolve(__dirname, '..', 'icons', 'icon-source.svg');

const targets = [
  { size: 192, out: 'icon-192x192.png' },
  { size: 512, out: 'icon-512x512.png' }
];

const svg = await readFile(sourcePath);

for (const { size, out } of targets) {
  const buffer = await sharp(svg)
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toBuffer();
  const outPath = resolve(__dirname, '..', 'icons', out);
  await writeFile(outPath, buffer);
  console.log(`✓ ${out} (${buffer.length} bytes)`);
}
