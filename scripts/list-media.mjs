const UA = 'BrandoraMuseumProject/1.0 (educational museum project)';
const pages = ['Apple Inc.','Apple I','Apple II','Macintosh 128K','iMac G3','iPhone (1st generation)','Steve Jobs','Steve Wozniak','Ford Motor Company','Ford Model T','Henry Ford','Ford Quadricycle','Coca-Cola','Coca-Cola bottle','Asa Griggs Candler','John Stith Pemberton','Kodak','Kodak Brownie','George Eastman','Nokia','Nokia 3310','Nokia 6110','History of Nokia','Toyota','Toyota AA','Toyota Corolla','Toyota Prius','Kiichiro Toyoda','Sakichi Toyoda','Sony','Walkman','Sony Trinitron','PlayStation (console)','Akio Morita','Masaru Ibuka','Blockbuster LLC','Starbucks','Howard Schultz','Starbucks Center','Wall Street Crash of 1929','Sony Building (Tokyo)','Toyota Industries','Coca-Cola/Archive','History of Apple Inc.'];
const skip = /logo|icon|symbol|flag|ambox|commons|wiki|edit-|padlock|question|portal|increase|decrease|red_pog|folder|sound|poster|barnstar|star|arrow|stub|emblem|seal|coat_of_arms|map|chart|graph|locator|blank/i;
for (const p of pages) {
  try {
    const r = await fetch(`https://en.wikipedia.org/api/rest_v1/page/media-list/${encodeURIComponent(p)}`, { headers: { 'User-Agent': UA } });
    if (!r.ok) { console.log(`\n## ${p} -> HTTP ${r.status}`); await new Promise(r=>setTimeout(r,400)); continue; }
    const j = await r.json();
    const items = (j.items||[]).filter(i => i.type==='image' && i.title && !skip.test(i.title) && /\.(jpe?g|png|tiff?)$/i.test(i.title));
    console.log(`\n## ${p} (${items.length})`);
    for (const i of items.slice(0, 14)) console.log('  ' + i.title);
  } catch(e) { console.log(`\n## ${p} -> ERR ${e.message}`); }
  await new Promise(r=>setTimeout(r,450));
}
