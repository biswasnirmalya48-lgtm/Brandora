const UA = 'BrandoraMuseumProject/1.0 (educational museum project; contact brandora@example.org)';
const skip = /logo|icon|symbol|flag|ambox|commons|wiki|edit-|padlock|question|portal|increase|decrease|red_pog|folder|sound|poster|barnstar|star|arrow|stub|emblem|seal|coat_of_arms|map|chart|graph|locator|blank|disambig|nuvola|crystal|merge|split|signature|wiktionary|wikiquote|wikisource|flag_of|icon|seal|barnstar|portal|weasel|refimprove|more_citations|cn|notice/i;
async function batch(titles) {
  const url = `https://en.wikipedia.org/w/api.php?action=query&format=json&prop=images&imlimit=500&titles=${encodeURIComponent(titles.join('|'))}&redirects=1`;
  const r = await fetch(url, { headers: { 'User-Agent': UA } });
  console.log(`\n=== batch status ${r.status} ===`);
  if (!r.ok) { console.log((await r.text()).slice(0, 200)); return false; }
  const j = await r.json();
  for (const p of Object.values(j?.query?.pages ?? {})) {
    const imgs = (p.images ?? []).map(i => i.title).filter(t => /\.(jpe?g|png|tiff?)$/i.test(t) && !skip.test(t));
    console.log(`\n## ${p.title} (${imgs.length})`);
    for (const t of imgs.slice(0, 30)) console.log('  ' + t);
  }
  return true;
}
await batch(['Ford Motor Company','Ford Model T','Coca-Cola','Coca-Cola bottle','John Stith Pemberton','Asa Griggs Candler','Kodak','Kodak Brownie','George Eastman','Nokia','Nokia 3310','Nokia 6110']);
await new Promise(r => setTimeout(r, 8000));
await batch(['History of Nokia','Toyota','Toyota AA','Toyota Corolla','Toyota Prius','Starbucks','Howard Schultz','Starbucks Center','Wall Street Crash of 1929','Sony Building (Tokyo)']);
