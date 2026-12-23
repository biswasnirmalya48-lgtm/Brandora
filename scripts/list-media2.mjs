const UA = 'BrandoraMuseumProject/1.0 (educational museum project)';
const titles = ['Ford Motor Company','Ford Model T','Henry Ford','Ford Quadricycle','Assembly line','Coca-Cola','Coca-Cola bottle','Asa Griggs Candler','John Stith Pemberton','Kodak','Kodak Brownie','George Eastman','Nokia','Nokia 3310','Nokia 6110','History of Nokia','Toyota','Toyota AA','Toyota Corolla','Toyota Prius','Wall Street Crash of 1929','Starbucks Center','Howard Schultz','Sony Building (Tokyo)','Toyota Industries'];
const skip = /logo|icon|symbol|flag|ambox|commons|wiki|edit-|padlock|question|portal|increase|decrease|red_pog|folder|sound|poster|barnstar|star|arrow|stub|emblem|seal|coat_of_arms|map|chart|graph|locator|blank|disambig|nuvola|crystal|merge|split|portal|emblem|signature|wiktionary|wikiquote|wikisource/i;
const url = `https://en.wikipedia.org/w/api.php?action=query&format=json&prop=images&imlimit=500&titles=${encodeURIComponent(titles.join('|'))}&redirects=1`;
const r = await fetch(url, { headers: { 'User-Agent': UA } });
console.log('status', r.status);
const j = await r.json();
for (const p of Object.values(j?.query?.pages ?? {})) {
  const imgs = (p.images ?? []).map(i => i.title).filter(t => /\.(jpe?g|png|tiff?)$/i.test(t) && !skip.test(t));
  console.log(`\n## ${p.title} (${imgs.length})`);
  for (const t of imgs.slice(0, 40)) console.log('  ' + t);
}
