import { writeFile, readFile } from 'node:fs/promises';
const UA = 'BrandoraMuseumProject/1.0 (educational museum project)';
const queries = JSON.parse(process.argv[2]);
const outFile = new URL('./openverse-out.json', import.meta.url);
let store = {};
try { store = JSON.parse(await readFile(outFile, 'utf8')); } catch {}
for (const q of queries) {
  const params = new URLSearchParams({ q, license: 'cc0,pdm,by,by-sa', page_size: '8', mature: 'false' });
  let r = await fetch(`https://api.openverse.org/v1/images/?${params}`, { headers: { 'User-Agent': UA } });
  if (r.status === 429) { await new Promise(r => setTimeout(r, 15000)); r = await fetch(`https://api.openverse.org/v1/images/?${params}`, { headers: { 'User-Agent': UA } }); }
  console.log(`\n## ${q} [${r.status}]`);
  if (!r.ok) { console.log('  ' + (await r.text()).slice(0, 120)); continue; }
  const j = await r.json();
  const results = (j.results || []).filter(x => x.width >= 700).slice(0, 6);
  store[q] = results.map(x => ({ id: x.id, title: x.title?.slice(0, 90), creator: x.creator?.slice(0, 50), license: x.license, lv: x.license_version, source: x.source, w: x.width, h: x.height, url: x.url, landing: x.foreign_landing_url, date: x.date_taken || x.created_at || '' }));
  for (const [i, x] of store[q].entries()) console.log(`  ${i}) [${x.license} ${x.lv}] ${x.w}x${x.h} | ${x.title} | ${x.creator} | ${x.source}`);
  await new Promise(r => setTimeout(r, 1300));
}
await writeFile(outFile, JSON.stringify(store, null, 2));
