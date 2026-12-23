import { writeFile, readFile } from 'node:fs/promises';
const UA = 'BrandoraMuseumProject/1.0 (educational museum project; contact brandora@example.org)';
const titles = ['File:PSone-Console-Set-NoLCD.png','File:PlayStation-SCPH-1000-with-Controller.jpg','File:Sony-PlayStation-1001-Console-Set.png','File:PSX-Console-wController.jpg','File:Original PlayStation console.jpg','File:Nokia 3310 Blue R7309170 (retouch).png','File:Nokia 9000 Communicator.jpg'];
const params = new URLSearchParams({ action:'query', format:'json', titles: titles.join('|'), prop:'imageinfo', iiprop:'url|size|mime|extmetadata', iiurlwidth:'1400', iiextmetadatafilter:'LicenseShortName|Artist|DateTimeOriginal|ImageDescription' });
await new Promise(r => setTimeout(r, 6000));
const r = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`, { headers: { 'User-Agent': UA } });
console.log('\nstatus', r.status);
if (r.ok) {
  const j = await r.json();
  const out = JSON.parse(await readFile(new URL('./check-out.json', import.meta.url), 'utf8'));
  const strip = (s) => (s ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  for (const p of Object.values(j.query.pages)) {
    if (p.missing !== undefined) { console.log('MISSING |', p.title); continue; }
    const ii = p.imageinfo[0]; const m = ii.extmetadata ?? {};
    out['File:' + p.title.replace(/^File:/, '')] = { title: p.title, w: ii.width, h: ii.height, mime: ii.mime, thumb: ii.thumburl, page: ii.descriptionurl, license: strip(m.LicenseShortName?.value), artist: strip(m.Artist?.value).slice(0,150), date: strip(m.DateTimeOriginal?.value).slice(0,60), desc: strip(m.ImageDescription?.value).slice(0,260) };
    console.log('OK |', p.title, '|', ii.width + 'x' + ii.height, '|', strip(m.LicenseShortName?.value), '|', strip(m.Artist?.value).slice(0,40), '|', strip(m.ImageDescription?.value).slice(0,120));
  }
  await writeFile(new URL('./check-out.json', import.meta.url), JSON.stringify(out, null, 2));
} else console.log((await r.text()).slice(0, 200));
