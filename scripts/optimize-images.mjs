// Build small copies of every archive picture so cards load a light file,
// not the multi-megabyte original from Wikimedia Commons.
// Copies are generated at build time and are not committed.
import sharp from 'sharp';
import { readFile, mkdir, access } from 'node:fs/promises';
import path from 'node:path';

const WIDTHS = [480, 960, 1600];
const root = process.cwd();
const manifest = JSON.parse(await readFile(path.join(root, 'src/data/images.json'), 'utf8'));

async function exists(file) {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

let made = 0;
let skipped = 0;

for (const meta of Object.values(manifest)) {
  const source = path.join(root, 'public', meta.file);
  const name = path.basename(meta.file);
  const isPng = name.toLowerCase().endsWith('.png');

  for (const width of WIDTHS) {
    if (meta.width < width) continue;
    const dir = path.join(root, 'public/images', `w${width}`);
    await mkdir(dir, { recursive: true });
    const target = path.join(dir, name);
    if (await exists(target)) {
      skipped += 1;
      continue;
    }
    const pipeline = sharp(source).rotate().resize({ width, withoutEnlargement: true });
    if (isPng) await pipeline.png({ compressionLevel: 9 }).toFile(target);
    else await pipeline.jpeg({ quality: 72, mozjpeg: true }).toFile(target);
    made += 1;
  }
}

console.log(`images: ${made} copies made, ${skipped} already present`);
