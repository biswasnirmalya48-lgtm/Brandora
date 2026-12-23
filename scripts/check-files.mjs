import { writeFile } from 'node:fs/promises';
const UA = 'BrandoraMuseumProject/1.0 (educational museum project; contact brandora@example.org)';
const titles = [
 'File:Library of Congress Main Reading Room.jpg','File:Loc reading room.jpg','File:LOC Main Reading Room Highsmith.jpg','File:Main Reading Room, Library of Congress.jpg',
 'File:Ford assembly line - 1913 (restored).jpg','File:Crowd outside nyse.jpg',
 'File:CopsonApple1 2k cropped.jpg','File:Apple Garage.jpg','File:Apple 1 Advertisement Oct 1976.jpg','File:Apple II Plus cropped.jpg','File:Apple II-IMG 7064.jpg',
 'File:Steve Jobs and Macintosh computer, January 1984, by Bernard Gotfryd - edited.jpg','File:IMac G3 Bondi Blue, three-quarters view.png','File:IPhone First Generation 8GB (3677961514).jpg','File:Steve Jobs Headshot 2010 (cropped 6).jpg','File:Steve Wozniak by Gage Skidmore 3 (cropped).jpg',
 'File:1908 Ford Model T.jpg','File:1896 Ford Quadricycle Runabout (14454150721).jpg','File:1896 Ford Quadricycle replica (3441685744).jpg','File:Henry ford 1919.jpg','File:First and Ten Millionth Ford.jpg','File:1925 Ford Model T touring.jpg',
 'File:Cocacola-5cents-1900 edit1.jpg','File:Coca-Cola 1915 Contour bottle.jpg','File:ContourBottleConceptSketch.jpg','File:John Pemberton.jpg','File:Asa G. C..jpg','File:Pembertoncokeanzeige.jpg','File:19th century Coca-Cola coupon.jpg',
 'File:Eastman Kodak HQ 1900.jpg','File:GeorgeEastman2.jpg','File:George Eastman founder of Eastman Kodak Company.jpg','File:Kodak Brownie 2A, Model A.jpg','File:You press the button, we do the rest (Kodak).jpg','File:Folding Pocket Kodak Camera ad 1900.jpg','File:Kodak Tower Commercial Street (adjusted).jpg','File:Brownie2 overview3.jpg',
 'File:Nokia 3310 grey all sides.jpg','File:Nokia3310 Sahara Gelb.jpg','File:Nokia 6110 blue-92107.jpg','File:As Time Goes By (Nokia 9000 Communicator & E7).jpg','File:NokiaBuilding4.jpg','File:Midpoint Nokia Karaportti.jpg','File:Fredrik Idestam.png','File:Nokia mobile phones.jpg'
];
const titles2 = [
 'File:1936 Toyoda Model AA 03.jpg','File:1968 Toyota Corolla 1100 Deluxe.jpg','File:1998 Toyota Prius NHW10 Silver Strara Metallic (front).jpg','File:Sakichi TOYODA.jpg','File:Kiichiro Toyoda.jpg','File:Headquarter of Toyota Motor Corporation 3.JPG','File:1936 Toyoda AA 3.3litre 6cylinder 62hp.JPG',
 'File:Original Sony Walkman TPS-L2.JPG','File:Trinitron KV-1320UB front.jpg','File:PlayStation-SCPH-1000-with-Controller.png','File:Sony old headquarters in Gotenyama, Oct 2005.jpg','File:Morita Akio.jpg','File:Ibuka Masaru at Sony.png','File:Sony-1945-rice-cooker-2.jpg','File:Advertising For Sony Transistor Radios (TR-6, TR-63 & TR-72) In The Vancouver Sun Newspaper, July 26, 1957 (46264879332).jpg',
 'File:Blockbuster in Clermont (2).jpg','File:Interior of last Blockbuster Video.jpg','File:BlockBuster-Video-Store-Closed.jpg','File:Blockbuster membership card.jpg','File:BlockbusterMoncton b.jpg',
 'File:Roy Street Coffee & Tea, Seattle - 01.jpg','File:Original Starbucks.jpg','File:Starbucks Pike Place Market.jpg','File:First Starbucks.jpg','File:Howard Schultz by Gage Skidmore.jpg','File:Howard Schultz (33059510518).jpg','File:Starbucks Center.jpg','File:Starbucks Headquarters Seattle.jpg','File:Starbucks Center Seattle.jpg',
 'File:Inside a Starbucks store.jpg','File:Starbucks Coffee, Pike Place Market, Seattle.jpg'
];
async function info(list) {
  const params = new URLSearchParams({ action:'query', format:'json', titles: list.join('|'), prop:'imageinfo', iiprop:'url|size|mime|extmetadata', iiurlwidth:'1400', iiextmetadatafilter:'LicenseShortName|Artist|DateTimeOriginal|ImageDescription|Credit|LicenseUrl|UsageTerms' });
  const r = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`, { headers: { 'User-Agent': UA } });
  if (!r.ok) { console.log('HTTP', r.status, (await r.text()).slice(0, 150)); return null; }
  return r.json();
}
await new Promise(r => setTimeout(r, 5000));
const all = {};
for (const list of [titles, titles2]) {
  let j = null;
  for (let attempt = 0; attempt < 3 && !j; attempt++) {
    j = await info(list);
    if (!j) await new Promise(r => setTimeout(r, 20000));
  }
  if (!j) continue;
  const norm = Object.fromEntries((j.query?.normalized ?? []).map(n => [n.to, n.from]));
  for (const p of Object.values(j.query?.pages ?? {})) {
    const orig = norm[p.title] ?? p.title;
    if (p.missing !== undefined) { all[orig] = { missing: true }; continue; }
    const ii = p.imageinfo?.[0] ?? {}; const m = ii.extmetadata ?? {};
    const strip = (s) => (s ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    all[orig] = { title: p.title, w: ii.width, h: ii.height, mime: ii.mime, thumb: ii.thumburl, page: ii.descriptionurl, license: strip(m.LicenseShortName?.value), licenseUrl: m.LicenseUrl?.value, artist: strip(m.Artist?.value).slice(0, 150), date: strip(m.DateTimeOriginal?.value).slice(0, 60), credit: strip(m.Credit?.value).slice(0, 100), desc: strip(m.ImageDescription?.value).slice(0, 260) };
  }
  await new Promise(r => setTimeout(r, 10000));
}
await writeFile(new URL('./check-out.json', import.meta.url), JSON.stringify(all, null, 2));
for (const [k, v] of Object.entries(all)) {
  if (v.missing) console.log(`MISSING | ${k}`);
  else console.log(`OK | ${k} | ${v.w}x${v.h} ${v.mime} | ${v.license} | ${v.artist.slice(0,40)} | ${v.date} | ${v.desc.slice(0,90)}`);
}
