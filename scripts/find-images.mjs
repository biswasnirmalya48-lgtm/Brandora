// Search Wikimedia Commons for candidate historical images and print licence + size.
// Run: node scripts/find-images.mjs
import { writeFile } from 'node:fs/promises';

const QUERIES = [
  'Apple I computer', 'Apple II computer', 'iMac G3', 'Macintosh 128K', 'iPhone 2007 original',
  'Steve Jobs 1977', 'Steve Wozniak', 'Ford Model T touring', 'Ford assembly line 1913', 'Henry Ford',
  'Ford Quadricycle', 'Coca-Cola contour bottle', 'Coca-Cola advertisement 1890', 'Asa Griggs Candler',
  'John Pemberton Coca-Cola', 'Kodak Brownie camera', 'Kodak No. 1 camera', 'George Eastman', 'Kodak building Rochester',
  'Nokia 3310', 'Nokia 6110', 'Nokia headquarters', 'Nokia rubber boots', 'Toyota AA', 'Toyota Corolla 1966',
  'Toyota Prius first generation', 'Kiichiro Toyoda', 'Sakichi Toyoda', 'Sony Walkman TPS-L2', 'Sony Trinitron',
  'PlayStation original console', 'Akio Morita', 'Masaru Ibuka', 'Blockbuster store', 'Blockbuster Video VHS',
  'Starbucks Pike Place Market', 'Starbucks Center Seattle', 'Howard Schultz', '1929 stock market crash crowd',
  'old library reading room', 'Ford assembly line', 'Wright Flyer first flight', 'Sony headquarters Tokyo',
];

const API = 'https://commons.wikimedia.org/w/api.php';
const UA = 'BrandoraEducationalProject/1.0 (school history project; contact: local)';

async function search(query) {
  const params = new URLSearchParams({
    action: 'query', format: 'json', origin: '*',
    generator: 'search', gsrnamespace: '6', gsrsearch: query, gsrlimit: '7',
    prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: '400',
    iiextmetadatafilter: 'LicenseShortName|Artist|DateTimeOriginal|ImageDescription',
  });
  const res = await fetch(`${API}?${params}`, { headers: { 'User-Agent': UA } });
  if (!res.ok) return [];
  const data = await res.json();
  const pages = Object.values(data?.query?.pages ?? {});
  pages.sort((a, b) => a.index - b.index);
  return pages.map((p) => {
    const ii = p.imageinfo?.[0] ?? {};
    const meta = ii.extmetadata ?? {};
    return {
      title: p.title,
      width: ii.width, height: ii.height, mime: ii.mime,
      license: (meta.LicenseShortName?.value ?? '').replace(/<[^>]+>/g, ''),
      artist: (meta.Artist?.value ?? '').replace(/<[^>]+>/g, '').slice(0, 60),
      date: (meta.DateTimeOriginal?.value ?? '').replace(/<[^>]+>/g, '').slice(0, 30),
    };
  });
}

const out = {};
for (const q of QUERIES) {
  try {
    out[q] = await search(q);
    console.log(`\n## ${q}`);
    for (const r of out[q]) {
      if (!/image\/(jpeg|png|gif|tiff|webp)/.test(r.mime)) continue;
      console.log(`  [${r.license}] ${r.width}x${r.height} | ${r.title} | ${r.date} | ${r.artist}`);
    }
  } catch (e) {
    console.log(`\n## ${q} -> ERROR ${e.message}`);
  }
  await new Promise((r) => setTimeout(r, 250));
}
await writeFile(new URL('./find-out.json', import.meta.url), JSON.stringify(out, null, 2));
