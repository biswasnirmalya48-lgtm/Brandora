// Download the selected Wikimedia Commons images into public/images and write
// src/data/images.json with attribution, licence and caption metadata.
// Run: node scripts/fetch-images.mjs
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';

const UA = 'BrandoraMuseumProject/1.0 (educational museum project; contact brandora@example.org)';
const meta = JSON.parse(await readFile(new URL('./check-out.json', import.meta.url), 'utf8'));

// id, Commons file, editorial caption, date shown, kind, alt text
const PICKS = [
  ['reading-room', 'File:LOC Main Reading Room Highsmith.jpg', 'The Main Reading Room of the Library of Congress, Washington, D.C. The room opened in 1897.', 'Photographed 2009', 'building', 'The domed Main Reading Room of the Library of Congress, with tiers of books and arched windows.'],
  ['ford-assembly-1913', 'File:Ford assembly line - 1913 (restored).jpg', "The moving assembly line at Ford's Highland Park plant in Michigan.", '1913', 'photograph', 'Workers stand along a long moving assembly line of Ford car chassis in 1913.'],
  ['nyse-crowd-1929', 'File:Crowd outside nyse.jpg', 'A crowd gathers outside the New York Stock Exchange after the Wall Street Crash.', '29 October 1929', 'photograph', 'A large crowd of men stands outside the New York Stock Exchange in October 1929.'],

  ['apple-i', 'File:CopsonApple1 2k cropped.jpg', 'An Apple I computer, the hand-built machine that started Apple in 1976.', 'Object: 1976', 'object', 'A green circuit board of an Apple I computer in a museum display.'],
  ['apple-garage', 'File:Apple Garage.jpg', 'The garage at 2066 Crist Drive in Los Altos, California, where the first Apple computers were assembled.', 'Photographed 2007', 'building', 'A suburban house with a closed garage door and a tree in front.'],
  ['apple-i-ad-1976', 'File:Apple 1 Advertisement Oct 1976.jpg', "Apple's first advertisement, for the Apple I computer, published in Interface magazine.", 'October 1976', 'advertisement', 'A black and white magazine advertisement reading Apple Computer, 666.66.'],
  ['apple-ii', 'File:Apple II-IMG 7064.jpg', 'An Apple II computer (1977) with a monitor and disk drives, photographed at the Musée Bolo.', 'Object: 1977', 'object', 'An Apple II computer with a small monitor and two disk drives.'],
  ['macintosh-1984', 'File:Steve Jobs and Macintosh computer, January 1984, by Bernard Gotfryd - edited.jpg', 'Steve Jobs introduces the Macintosh at the Boston Computer Society.', 'January 1984', 'photograph', 'Steve Jobs sits beside a Macintosh computer, holding a floppy disk.'],
  ['imac-g3', 'File:IMac G3 Bondi Blue, three-quarters view.png', 'The original iMac G3 in Bondi Blue (1998), the computer that helped bring Apple back to health.', 'Object: 1998', 'object', 'A translucent blue all-in-one iMac G3 computer seen from the front at an angle.'],
  ['iphone-2007', 'File:IPhone First Generation 8GB (3677961514).jpg', 'The first-generation iPhone (2007), photographed in 2009.', 'Object: 2007', 'object', 'A first-generation iPhone lying face up with its home screen showing.'],
  ['steve-jobs', 'File:Steve Jobs Headshot 2010 (cropped 6).jpg', 'Steve Jobs at the D8 conference in 2010.', '2010', 'portrait', 'Portrait of Steve Jobs wearing a black turtleneck and holding a glass of water.'],
  ['steve-wozniak', 'File:Steve Wozniak by Gage Skidmore 3 (cropped).jpg', 'Steve Wozniak at the 2017 World Business Forum.', '2017', 'portrait', 'Portrait of Steve Wozniak smiling, wearing a dark shirt.'],

  ['ford-model-t-1908', 'File:1908 Ford Model T.jpg', "The first Ford Model T touring car, as shown in Ford's full-page advertisement of 1908.", '1908', 'advertisement', 'A 1908 Ford Model T touring car with a driver and passengers.'],
  ['henry-ford', 'File:Henry ford 1919.jpg', 'Henry Ford, photographed by Fred Hartsook.', '1919', 'portrait', 'Black and white portrait of Henry Ford in a suit and tie.'],
  ['ford-ten-millionth', 'File:First and Ten Millionth Ford.jpg', 'The first Model T beside the ten-millionth, at the Highland Park plant.', '4 June 1924', 'photograph', 'Two Ford Model T cars parked side by side, with a large group of workers behind them.'],
  ['ford-model-t-1925', 'File:1925 Ford Model T touring.jpg', 'A 1925 Ford Model T touring car, the model that put the world on wheels.', 'Object: 1925', 'object', 'A black 1925 Ford Model T touring car parked on a street.'],
  ['ford-quadricycle', 'File:1896 Ford Quadricycle Runabout (14454150721).jpg', "Henry Ford's first car, the Quadricycle (1896), at The Henry Ford museum.", 'Object: 1896', 'object', 'A small four-wheeled horseless carriage with a metal frame and bicycle-style wheels.'],

  ['coca-cola-5cents', 'File:Cocacola-5cents-1900 edit1.jpg', "An 1890s advertising poster: 'Drink Coca-Cola 5¢'.", '1890s', 'advertisement', 'A colourful vintage poster of a well-dressed woman holding a glass of Coca-Cola.'],
  ['coca-cola-contour', 'File:Coca-Cola 1915 Contour bottle.jpg', 'A bottle made to the 1915 contour-bottle design, one of the most recognised packages in the world.', 'Design: 1915', 'object', 'A clear glass Coca-Cola contour bottle with a painted white logo.'],
  ['john-pemberton', 'File:John Pemberton.jpg', 'John Stith Pemberton, the Atlanta pharmacist who created Coca-Cola in 1886.', 'Before 1888', 'portrait', 'Black and white portrait of John Pemberton with a white beard.'],
  ['asa-candler', 'File:Asa G. C..jpg', 'Asa Griggs Candler, the businessman who turned Coca-Cola into a national company.', 'About 1900', 'portrait', 'Sepia portrait of Asa Candler in a dark suit.'],
  ['coca-cola-coupon', 'File:19th century Coca-Cola coupon.jpg', 'An early Coca-Cola coupon for a free glass, about 1888. Coupons helped spread the new drink.', 'About 1888', 'document', 'A small printed ticket offering a free glass of Coca-Cola.'],
  ['coca-cola-early-ad', 'File:Pembertoncokeanzeige.jpg', 'An early newspaper advertisement for Coca-Cola from the Pemberton years.', '1880s', 'advertisement', 'A small black and white newspaper advertisement for Coca-Cola syrup.'],

  ['george-eastman', 'File:George Eastman founder of Eastman Kodak Company.jpg', 'George Eastman, photographed by Paul Nadar in Paris.', '1890', 'portrait', 'Black and white portrait of George Eastman in a suit.'],
  ['eastman-hq-1900', 'File:Eastman Kodak HQ 1900.jpg', "Eastman Kodak's factory and main office in Rochester, New York.", 'About 1900–1910', 'building', 'A large brick factory complex with smoking chimneys seen from a distance.'],
  ['brownie-camera', 'File:Kodak Brownie 2A, Model A.jpg', 'A Kodak Brownie No. 2A camera. The first Brownie went on sale in 1900 for one dollar.', 'Object: 1900s', 'object', 'A box-shaped Kodak Brownie camera viewed from the front.'],
  ['kodak-press-button', 'File:You press the button, we do the rest (Kodak).jpg', "Kodak's famous 1889 advertisement: 'You press the button, we do the rest.'", '1889', 'advertisement', 'A vintage Kodak advertisement with a small camera drawing and the slogan You press the button, we do the rest.'],
  ['folding-pocket-kodak-ad-1900', 'File:Folding Pocket Kodak Camera ad 1900.jpg', 'A 1900 magazine advertisement for the Folding Pocket Kodak.', 'August 1900', 'advertisement', 'A full-page vintage advertisement showing a folding Kodak camera and sample photographs.'],
  ['kodak-tower', 'File:Kodak Tower Commercial Street (adjusted).jpg', 'The Kodak Tower in Rochester, New York, photographed in 2013.', 'Photographed 2013', 'building', 'A tall stone office tower rising above a street in Rochester, New York.'],

  ['fredrik-idestam', 'File:Fredrik Idestam.png', 'Fredrik Idestam, who founded the wood-pulp mill in 1865 that grew into Nokia.', '1860s–1870s', 'portrait', 'Black and white portrait of Fredrik Idestam with a beard.'],
  ['nokia-3310', 'File:Nokia 3310 grey all sides.jpg', 'The Nokia 3310 (2000), a sturdy phone that sold about 126 million units.', 'Object: 2000', 'object', 'A grey Nokia 3310 mobile phone shown from the front, back and sides.'],
  ['nokia-6110', 'File:Nokia 6110 blue-92107.jpg', 'A Nokia 6110, a popular business phone of the late 1990s.', 'Object: 1998', 'object', 'A blue Nokia 6110 mobile phone with a small antenna, seen from the front.'],
  ['nokia-communicator', 'File:As Time Goes By (Nokia 9000 Communicator & E7).jpg', 'The Nokia 9000 Communicator (1996) beside the Nokia E7 (2010).', '2011', 'object', 'A bulky Nokia 9000 Communicator next to a slim touchscreen Nokia E7.'],
  ['nokia-office', 'File:Midpoint Nokia Karaportti.jpg', 'A Nokia office at Karaportti in Espoo, Finland.', 'Photographed 2011', 'building', 'A glass-fronted office building with the Nokia name above the entrance.'],
  ['nokia-phones', 'File:Nokia mobile phones.jpg', 'A group of Nokia mobile phones from the years when Nokia led the world market.', 'Photographed 2017', 'object', 'Several Nokia mobile phones of different ages arranged on a white surface.'],

  ['toyota-aa-1936', 'File:1936 Toyoda Model AA 03.jpg', 'A 1936 Toyoda Model AA, the first production car from Kiichiro Toyoda’s company.', 'Object: 1936', 'object', 'A black 1936 Toyoda Model AA sedan on display in a museum.'],
  ['toyota-corolla-1968', 'File:1968 Toyota Corolla 1100 Deluxe.jpg', 'A first-generation Toyota Corolla (1968). The Corolla became the world’s best-selling car nameplate.', 'Object: 1968', 'object', 'A small white first-generation Toyota Corolla sedan parked indoors.'],
  ['toyota-prius-1998', 'File:1998 Toyota Prius NHW10 Silver Strara Metallic (front).jpg', 'A first-generation Toyota Prius (1998), the first mass-produced hybrid car.', 'Object: 1998', 'object', 'A silver first-generation Toyota Prius four-door sedan seen from the front.'],
  ['sakichi-toyoda', 'File:Sakichi TOYODA.jpg', 'Sakichi Toyoda, inventor of the automatic power loom and patriarch of the Toyoda family business.', 'By 1930', 'portrait', 'Black and white portrait of Sakichi Toyoda wearing round glasses.'],
  ['kiichiro-toyoda', 'File:Kiichiro Toyoda.jpg', 'Kiichiro Toyoda, who founded Toyota Motor Corporation in 1937.', 'Before 1952', 'portrait', 'Black and white portrait of Kiichiro Toyoda in a suit.'],
  ['toyota-hq', 'File:Headquarter of Toyota Motor Corporation 3.JPG', "Toyota Motor Corporation's headquarters in Toyota City, Aichi, Japan.", 'Photographed 2012', 'building', 'A tall modern office tower, the Toyota headquarters, against a blue sky.'],

  ['walkman-tps-l2', 'File:Original Sony Walkman TPS-L2.JPG', 'The original Sony Walkman TPS-L2 (1979), the first portable cassette player of its kind.', 'Object: 1979', 'object', 'A blue and silver Sony Walkman cassette player with orange headphones.'],
  ['trinitron', 'File:Trinitron KV-1320UB front.jpg', 'A Sony Trinitron colour television, model KV-1320UB, from the late 1960s.', 'Object: late 1960s', 'object', 'A small wood-panelled colour television with a Trinitron badge.'],
  ['sony-old-hq', 'File:Sony old headquarters in Gotenyama, Oct 2005.jpg', "Sony's former headquarters in Gotenyama, Tokyo, photographed in 2005.", 'Photographed 2005', 'building', 'A long white office building with flowers in front.'],
  ['akio-morita', 'File:Morita Akio.jpg', 'Akio Morita, co-founder of Sony.', '1965', 'portrait', 'Black and white portrait of Akio Morita in a suit.'],
  ['masaru-ibuka', 'File:Ibuka Masaru at Sony.png', 'Masaru Ibuka, co-founder of Sony, photographed in the 1960s.', '1960s', 'portrait', 'Black and white portrait of Masaru Ibuka wearing glasses.'],
  ['sony-radio-ad-1957', 'File:Advertising For Sony Transistor Radios (TR-6, TR-63 & TR-72) In The Vancouver Sun Newspaper, July 26, 1957 (46264879332).jpg', 'A 1957 newspaper advertisement for Sony transistor radios, part of the company’s first push into world markets.', '26 July 1957', 'advertisement', 'A newspaper page with an advertisement for three small Sony transistor radios.'],
  ['sony-rice-cooker', 'File:Sony-1945-rice-cooker-2.jpg', "Sony's first product: an electric rice cooker from the company's earliest years. It sold poorly.", 'Object: about 1945–46', 'object', 'A simple wooden tub with a metal top and an electric heating element, an early rice cooker.'],
  ['playstation', 'File:PlayStation-SCPH-1000-with-Controller.jpg', 'The original Sony PlayStation (SCPH-1000, 1994) with its controller and memory card.', 'Object: 1994', 'object', 'A grey Sony PlayStation console with a wired controller and memory card.'],

  ['blockbuster-store', 'File:Blockbuster in Clermont (2).jpg', 'A Blockbuster Video store in Clermont, Florida, photographed in 2007.', '2007', 'building', 'A blue and yellow Blockbuster Video store front with a ticket-shaped sign.'],
  ['blockbuster-interior', 'File:Interior of last Blockbuster Video.jpg', 'Inside the last Blockbuster store, in Bend, Oregon.', '2018', 'building', 'Rows of DVD and video cases on shelves inside a Blockbuster store.'],
  ['blockbuster-closed', 'File:BlockBuster-Video-Store-Closed.jpg', 'A closed Blockbuster store in 2012, after the company had left bankruptcy.', '2012', 'building', 'An empty Blockbuster store with a large for-lease sign in the window.'],
  ['blockbuster-card', 'File:Blockbuster membership card.jpg', 'A Blockbuster membership card.', '1990s', 'document', 'A blue Blockbuster Video membership card with a barcode.'],

  ['starbucks-pike-place', 'File:Original Starbucks.jpg', 'The original Starbucks store at Pike Place Market in Seattle, where the company began in 1971.', 'Photographed 2000s', 'building', 'The small original Starbucks store front with a brown awning at Pike Place Market.'],
  ['starbucks-hq', 'File:Starbucks Headquarters Seattle.jpg', "Starbucks' headquarters, the Starbucks Center, in Seattle.", 'Photographed 2006', 'building', 'A tall industrial brick building with the Starbucks name near the top, the company headquarters.'],
  ['howard-schultz', 'File:Howard Schultz by Gage Skidmore.jpg', 'Howard Schultz, who bought Starbucks in 1987 and led it as CEO for many years.', '2019', 'portrait', 'Portrait of Howard Schultz in a dark jacket, speaking at an event.'],
];

const LICENSE_URLS = {
  'CC BY-SA 4.0': 'https://creativecommons.org/licenses/by-sa/4.0/',
  'CC BY-SA 3.0': 'https://creativecommons.org/licenses/by-sa/3.0/',
  'CC BY-SA 2.0': 'https://creativecommons.org/licenses/by-sa/2.0/',
  'CC BY-SA 2.5': 'https://creativecommons.org/licenses/by-sa/2.5/',
  'CC BY-SA 2.0 fr': 'https://creativecommons.org/licenses/by-sa/2.0/fr/',
  'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/',
  'CC BY 3.0': 'https://creativecommons.org/licenses/by/3.0/',
  'CC BY 2.0': 'https://creativecommons.org/licenses/by/2.0/',
  'CC BY 2.5': 'https://creativecommons.org/licenses/by/2.5/',
  'CC0': 'https://creativecommons.org/publicdomain/zero/1.0/',
  'Public domain': '',
};

function cleanCreator(c) {
  return (c || 'Unknown author')
    .replace(/Unknown author\s+Unknown author/i, 'Unknown author')
    .replace(/\s+/g, ' ')
    .trim();
}

const outDir = new URL('../public/images/', import.meta.url);
await mkdir(outDir, { recursive: true });
const manifest = {};
let ok = 0, failed = 0;

for (const [id, title, caption, dateLabel, kind, alt] of PICKS) {
  const info = meta[title];
  if (!info || info.missing) { console.error(`NO METADATA: ${id} (${title})`); failed++; continue; }
  const ext = info.mime === 'image/png' ? 'png' : 'jpg';
  const file = `${id}.${ext}`;
  const url = (info.thumb || '').split('?')[0];
  let done = false;
  for (let attempt = 0; attempt < 3 && !done; attempt++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length < 1000) throw new Error('file too small');
      await writeFile(new URL(file, outDir), buf);
      done = true;
      ok++;
      console.log(`ok  ${file} (${(buf.length / 1024).toFixed(0)} KB)`);
    } catch (e) {
      if (attempt === 2) { console.error(`FAIL ${id}: ${e.message}`); failed++; }
      else await new Promise((r) => setTimeout(r, 2500));
    }
  }
  if (!done) continue;
  const license = (info.license || 'Public domain').trim();
  manifest[id] = {
    id, file: `/images/${file}`, width: info.w, height: info.h,
    title, caption, dateLabel, kind, alt,
    creator: cleanCreator(info.artist), license,
    licenseUrl: LICENSE_URLS[license] ?? '',
    sourceUrl: info.page, sourceName: 'Wikimedia Commons',
  };
  await new Promise((r) => setTimeout(r, 250));
}
await writeFile(new URL('../src/data/images.json', import.meta.url), JSON.stringify(manifest, null, 2));
console.log(`\nDone: ${ok} downloaded, ${failed} failed, ${Object.keys(manifest).length} in manifest.`);
