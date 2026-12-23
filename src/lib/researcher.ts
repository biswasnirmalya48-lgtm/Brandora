import { BRANDS, FOUNDERS, OBJECTS, STATUS_LABELS, brandBySlug, founderBySlug, storyBySlug } from '../data/index.js';
import type { Brand, EventCategory, Founder, SourceRef, TimelineEvent } from '../data/types.js';
import { normalizeText } from './archive.js';

export type AnswerMode = 'simple' | 'advanced';

export interface ResearchCard {
  brandSlug: string;
  title: string;
  subtitle: string;
  image: string;
  facts: { label: string; value: string }[];
}

export interface ResearchAnswer {
  title: string;
  /** Plain, short version for "Simple" mode */
  brief: string;
  /** Fuller version for "Advanced" mode */
  lead: string;
  verified: string[];
  interpretation: string;
  hypothesis?: string;
  deeper?: string[];
  card?: ResearchCard;
  sources: SourceRef[];
  followUps: string[];
  links?: { label: string; path: string }[];
  scope: 'brand' | 'compare' | 'founder' | 'archive';
  brandSlug?: string;
}

export const SUGGESTED_QUESTIONS = [
  'Why did Kodak fall behind in digital photography?',
  'How did Ford’s $5 day change work?',
  'Compare Apple and Nokia',
  'What if Blockbuster had bought Netflix?',
  'Who founded Toyota, and how did it begin?',
  'What does the Walkman teach us about new products?',
  'What lessons did Steve Jobs leave?',
  'Why did New Coke fail?',
];

const ALIASES: Record<string, string[]> = {
  apple: ['apple', 'iphone', 'ipod', 'ipad', 'imac', 'macintosh', 'steve jobs', 'wozniak'],
  ford: ['ford', 'model t', 'mustang', 'five-dollar day', '5 dollar day', '$5 day', 'five dollar day'],
  'coca-cola': ['coca-cola', 'coca cola', 'coke', 'new coke', 'contour bottle', 'pemberton', 'candler'],
  kodak: ['kodak', 'brownie', 'kodachrome', 'eastman', 'digital camera'],
  nokia: ['nokia', '3310', 'windows phone', 'symbian', 'communicator'],
  toyota: ['toyota', 'toyoda', 'corolla', 'prius', 'lexus', 'lean production', 'just-in-time', 'just in time', 'toyota production system'],
  sony: ['sony', 'walkman', 'playstation', 'trinitron', 'betamax', 'morita', 'ibuka'],
  blockbuster: ['blockbuster', 'netflix', 'late fee', 'late fees', 'video rental', 'dvd'],
  starbucks: ['starbucks', 'frappuccino', 'howard schultz', 'third place', 'espresso bar'],
};

const DISTINCTIVE_SURNAMES = ['jobs', 'wozniak', 'eastman', 'morita', 'ibuka', 'idestam', 'pemberton', 'candler', 'schultz', 'toyoda'];

function findFounder(q: string): Founder | undefined {
  for (const f of FOUNDERS) {
    const full = normalizeText(f.name);
    if (q.includes(full)) return f;
    const last = full.split(' ').slice(-1)[0];
    if (DISTINCTIVE_SURNAMES.includes(last) && new RegExp(`\\b${last}\\b`).test(q)) return f;
  }
  return undefined;
}

function findBrands(q: string): Brand[] {
  const hits: Array<{ brand: Brand; at: number }> = [];
  for (const brand of BRANDS) {
    const aliases = ALIASES[brand.slug] ?? [brand.slug];
    let at = -1;
    for (const alias of aliases) {
      const pos = q.indexOf(alias);
      if (pos !== -1 && (at === -1 || pos < at)) at = pos;
    }
    if (at !== -1) hits.push({ brand, at });
  }
  return hits.sort((a, b) => a.at - b.at).map((h) => h.brand);
}

function cardFor(brand: Brand): ResearchCard {
  return {
    brandSlug: brand.slug,
    title: brand.name,
    subtitle: `${brand.foundedLabel} · ${brand.country}`,
    image: brand.heroImage,
    facts: brand.facts.slice(0, 3),
  };
}

const eventLine = (e: TimelineEvent): string => `${e.year} — ${e.title}. ${e.text}`;

function sortByImportance(events: TimelineEvent[]): TimelineEvent[] {
  return [...events].sort((a, b) => b.importance - a.importance || a.year - b.year);
}

function byCategories(brand: Brand, cats: EventCategory[], count = 3): TimelineEvent[] {
  return sortByImportance(brand.timeline.filter((e) => cats.includes(e.category))).slice(0, count);
}

function keyEvents(brand: Brand, count = 3): TimelineEvent[] {
  return sortByImportance(brand.timeline.filter((e) => e.importance === 3)).slice(0, count);
}

function dedupeSources(list: SourceRef[]): SourceRef[] {
  const seen = new Set<string>();
  return list.filter((s) => (seen.has(s.url) ? false : (seen.add(s.url), true)));
}

function otherBrand(brand: Brand): Brand {
  const rel = brand.related.map((s) => brandBySlug(s)).find((b): b is Brand => Boolean(b));
  return rel ?? BRANDS.find((b) => b.slug !== brand.slug) ?? brand;
}

type Intent = 'whatif' | 'compare' | 'failure' | 'lesson' | 'founder' | 'innovation' | 'rise' | 'general';

function detectIntent(q: string, brandCount: number): Intent {
  if (/\bwhat if\b|\bsuppose\b|\bhypothetical\b|\bcounterfactual\b|\bwhat would have happened\b|\bcould have\b|\bwould have\b/.test(q)) return 'whatif';
  if (brandCount >= 2 || /\bcompare\b|\bversus\b|\bvs\.?\b|\bdifference between\b|\bboth\b/.test(q)) return 'compare';
  if (/\bfail|\bfell\b|\bfall\b|\bdecline|\bcollapse|\bbankrupt|\blose\b|\blost\b|\bmistake|\bwrong\b|\bcrisis|\bscandal|\btrouble|\bstumble|\bproblem/.test(q)) return 'failure';
  if (/\blesson|\blearn|\badvice|\bteach|\bwisdom|\btakeaway|\bwhat can (founders|companies|businesses|we)\b/.test(q)) return 'lesson';
  if (/\bfounder|\bwho (started|founded|created|made|invented)|\bbegan\b|\bbeginning|\borigin/.test(q)) return 'founder';
  if (/\binvent|\binnovation|\bproduct|\btechnology|\bfirst\b|\bbreakthrough|\bchange the world|\bbest-selling|\bdesign/.test(q)) return 'innovation';
  if (/\brise\b|\bgrow\b|\bgrew\b|\bsuccess|\blargest\b|\bbiggest\b|\bglobal\b|\bleader\b|\bdominat|\bhow did .* (become|build|win)\b/.test(q)) return 'rise';
  return 'general';
}

function brandAnswer(brand: Brand, intent: Intent): ResearchAnswer {
  const other = otherBrand(brand);
  const baseSources = dedupeSources(brand.sources).slice(0, 3);

  if (intent === 'whatif') {
    return {
      title: `A hypothetical: what if ${brand.name} had chosen differently?`,
      brief: `This is a hypothetical question, not a historical fact. ${brand.whatIf}`,
      lead: `Hypothetical scenarios explore what might have happened. They cannot be proved. ${brand.whatIf} The verified record below shows what actually happened.`,
      verified: keyEvents(brand, 2).map(eventLine),
      interpretation: `Interpretation: ${brand.lessons[0]}`,
      hypothesis: brand.whatIf,
      sources: baseSources,
      followUps: [`Why did ${brand.name} ${brand.status === 'fallen' ? 'fail' : 'struggle'}?`, `What lessons did ${brand.name} leave?`, `Tell me the story of ${brand.name}`],
      links: [{ label: `Open the ${brand.name} story`, path: `/brand/${brand.slug}` }],
      scope: 'brand',
      brandSlug: brand.slug,
      card: cardFor(brand),
    };
  }

  if (intent === 'failure') {
    const fails = sortByImportance(brand.timeline.filter((e) => e.category === 'failures')).slice(0, 3);
    const leadFails = fails.length ? fails.map((e) => `${e.title} (${e.year})`).join('; ') : 'no single collapse';
    const brief =
      brand.status === 'fallen'
        ? `${brand.name} fell from the top: ${brand.outcomeLabel.replace(/^Fell from the top — /i, '')}. Its setbacks include ${leadFails}.`
        : `${brand.name} did not fall, but it had serious setbacks, including ${leadFails}. Today it is ${brand.outcomeLabel.replace(/^Still standing — /i, '').toLowerCase()}.`;
    const lead = `${brand.summary} The archive tags the following moments as failures or setbacks: ${leadFails}. Each one limited the company’s choices or damaged its reputation.`;
    return {
      title: brand.status === 'fallen' ? `Why ${brand.name} fell` : `Where ${brand.name} stumbled`,
      brief,
      lead,
      verified: fails.map(eventLine),
      interpretation: `Interpretation: ${brand.lessons[0]} ${brand.lessons[brand.lessons.length - 1]}`,
      deeper: byCategories(brand, ['business', 'leadership'], 2).map(eventLine),
      sources: baseSources,
      followUps: [`What lessons did ${brand.name} leave?`, `What if ${brand.name} had changed sooner?`, `Compare ${brand.name} with ${other.name}`],
      links: [
        { label: `${brand.name} timeline`, path: `/brand/${brand.slug}#timeline` },
        ...(brand.storySlug ? [{ label: 'Read the full case study', path: `/stories/${brand.storySlug}` }] : []),
      ],
      scope: 'brand',
      brandSlug: brand.slug,
      card: cardFor(brand),
    };
  }

  if (intent === 'lesson') {
    return {
      title: `Lessons from ${brand.name}`,
      brief: `The clearest lesson from ${brand.name}: ${brand.lessons[0]}`,
      lead: `Here is what the archive suggests we can learn from ${brand.name}. ${brand.lessons[0]} ${brand.lessons[1] ?? ''}`,
      verified: keyEvents(brand, 3).map(eventLine),
      interpretation: `Interpretation: ${brand.lessons.slice(2).join(' ') || brand.legacy}`,
      deeper: [brand.legacy],
      sources: baseSources,
      followUps: [
        `Why did ${brand.name} ${brand.status === 'fallen' ? 'fail' : 'struggle'}?`,
        `What did ${brand.name} invent?`,
        `Compare ${brand.name} with ${other.name}`,
      ],
      links: [
        { label: `All lessons from ${brand.name}`, path: `/brand/${brand.slug}#lessons` },
        ...(brand.storySlug ? [{ label: 'Read the case study', path: `/stories/${brand.storySlug}` }] : []),
      ],
      scope: 'brand',
      brandSlug: brand.slug,
      card: cardFor(brand),
    };
  }

  if (intent === 'founder') {
    const founders = brand.founderSlugs.map((s) => founderBySlug(s)).filter((f): f is Founder => Boolean(f));
    const first = founders[0];
    if (first) {
      const tips = first.lessons.map((l) => `${l.title}: ${l.text}`).join(' ');
      return {
        title: `The founders of ${brand.name}`,
        brief: `${brand.name} was founded by ${brand.founders.join(', ')}. ${first.summary}`,
        lead: `${brand.name} was founded by ${brand.founders.join(', ')}. ${first.summary} ${first.intro[0]}`,
        verified: sortByImportance(first.timeline).slice(0, 3).map(eventLine),
        interpretation: `Interpretation: ${tips}`,
        deeper: [...first.intro.slice(1), brand.tagline],
        sources: dedupeSources([...first.sources, ...brand.sources]).slice(0, 4),
        followUps: [
          `What lessons can we learn from ${first.name}?`,
          `How did ${brand.name} begin?`,
          `Why did ${brand.name} ${brand.status === 'fallen' ? 'fail' : 'become successful'}?`,
        ],
        links: [
          { label: `Read ${first.name}’s profile`, path: `/founder/${first.slug}` },
          ...founders.slice(1).map((f) => ({ label: `${f.name}’s profile`, path: `/founder/${f.slug}` })),
        ],
        scope: 'brand',
        brandSlug: brand.slug,
        card: cardFor(brand),
      };
    }
  }

  if (intent === 'innovation') {
    const events = byCategories(brand, ['products', 'innovation'], 3);
    const top = events[0];
    return {
      title: `What ${brand.name} invented`,
      brief: top
        ? `A defining moment for ${brand.name} came in ${top.year}: ${top.title} ${brand.riseStat ? `At its height the company reached ${brand.riseStat.value} — ${brand.riseStat.label}.` : brand.tagline}`
        : brand.tagline,
      lead: `${brand.name}’s history is marked by a series of products and technical firsts. A defining moment came in ${top?.year ?? brand.founded}: ${top?.title ?? brand.tagline}. ${brand.summary}`,
      verified: events.map(eventLine),
      interpretation: `Interpretation: ${brand.lessons[0]}`,
      deeper: [brand.legacy],
      sources: baseSources,
      followUps: [
        `What lessons did ${brand.name} leave?`,
        `Why did ${brand.name} ${brand.status === 'fallen' ? 'fail' : 'grow'}?`,
        `Who founded ${brand.name}?`,
      ],
      links: [{ label: `${brand.name} timeline`, path: `/brand/${brand.slug}#timeline` }],
      scope: 'brand',
      brandSlug: brand.slug,
      card: cardFor(brand),
    };
  }

  if (intent === 'rise') {
    const events = sortByImportance(
      brand.timeline.filter((e) => ['business', 'expansion', 'finance', 'products', 'innovation'].includes(e.category)),
    ).slice(0, 3);
    const scale = brand.riseStat
      ? `At its height, the archive records this measure of scale: ${brand.riseStat.value} — ${brand.riseStat.label}.`
      : `${brand.outcomeLabel}.`;
    return {
      title: `How ${brand.name} grew`,
      brief: `${brand.name} began in ${brand.founded}. ${scale}`,
      lead: `${brand.name} began in ${brand.founded} (${brand.foundedLabel}). ${brand.summary} ${scale}`,
      verified: events.map(eventLine),
      interpretation: `Interpretation: ${brand.lessons[0]} ${brand.lessons[1] ?? ''}`,
      deeper: [brand.legacy],
      sources: baseSources,
      followUps: [`Why did ${brand.name} ${brand.status === 'fallen' ? 'fail' : 'struggle'}?`, `What did ${brand.name} invent?`, `What lessons did ${brand.name} leave?`],
      links: [{ label: `Open the ${brand.name} story`, path: `/brand/${brand.slug}` }],
      scope: 'brand',
      brandSlug: brand.slug,
      card: cardFor(brand),
    };
  }

  // General overview
  return {
    title: `${brand.name} at a glance`,
    brief: brand.summary,
    lead: `${brand.summary} ${brand.intro[0]}`,
    verified: keyEvents(brand, 3).map(eventLine),
    interpretation: `Interpretation: ${brand.lessons[0]} This is a reading of the record, not a verified fact.`,
    deeper: [brand.legacy],
    sources: baseSources,
    followUps:
      brand.status === 'fallen'
        ? [`Why did ${brand.name} fail?`, `What lessons did ${brand.name} leave?`, `What if ${brand.name} had changed sooner?`]
        : [`How did ${brand.name} grow?`, `What lessons did ${brand.name} leave?`, `Who founded ${brand.name}?`],
    links: [
      { label: `Open the ${brand.name} story`, path: `/brand/${brand.slug}` },
      ...(brand.storySlug ? [{ label: 'Read the case study', path: `/stories/${brand.storySlug}` }] : []),
    ],
    scope: 'brand',
    brandSlug: brand.slug,
    card: cardFor(brand),
  };
}

function founderAnswer(founder: Founder, _q: string, brand: Brand | undefined, intent: Intent): ResearchAnswer {
  const tips = founder.lessons.map((l) => `${l.title}: ${l.text}`).join(' ');
  const whatIf = intent === 'whatif' && brand ? brand.whatIf : undefined;
  return {
    title: founder.name,
    brief: founder.summary,
    lead: `${founder.summary} ${founder.intro[0]}`,
    verified: sortByImportance(founder.timeline).slice(0, 4).map(eventLine),
    interpretation: `Interpretation: ${tips}`,
    hypothesis: whatIf,
    deeper: [founder.intro[1], founder.quote ? `In their own words: “${founder.quote}”` : ''].filter(Boolean),
    sources: dedupeSources(founder.sources).slice(0, 3),
    followUps: [
      `What lessons can we learn from ${founder.name}?`,
      brand ? `Why did ${brand.name} ${brand.status === 'fallen' ? 'fail' : 'grow'}?` : 'How did this company begin?',
      brand ? `What did ${brand.name} invent?` : 'Compare two companies in the archive',
    ],
    links: [
      { label: `Read ${founder.name}’s profile`, path: `/founder/${founder.slug}` },
      ...(brand ? [{ label: `Open the ${brand.name} story`, path: `/brand/${brand.slug}` }] : []),
    ],
    scope: 'founder',
    brandSlug: brand?.slug,
    card: brand ? cardFor(brand) : undefined,
  };
}

function compareAnswer(a: Brand, b: Brand): ResearchAnswer {
  const leadA = keyEvents(a, 1)[0];
  const leadB = keyEvents(b, 1)[0];
  return {
    title: `${a.name} and ${b.name}, compared`,
    brief: `${a.name} began in ${a.founded} and is ${STATUS_LABELS[a.status].toLowerCase()}. ${b.name} began in ${b.founded} and is ${STATUS_LABELS[b.status].toLowerCase()}.`,
    lead: `${a.name} (${a.founded}, ${a.country}) and ${b.name} (${b.founded}, ${b.country}) took different paths. ${a.name}: ${a.tagline} ${b.name}: ${b.tagline}`,
    verified: [
      `${a.name} — founded ${a.foundedLabel}; ${a.country}; ${a.outcomeLabel}.`,
      ...(leadA ? [`${a.name}: ${eventLine(leadA)}`] : []),
      `${b.name} — founded ${b.foundedLabel}; ${b.country}; ${b.outcomeLabel}.`,
      ...(leadB ? [`${b.name}: ${eventLine(leadB)}`] : []),
    ],
    interpretation: `Interpretation: ${a.name}: ${a.lessons[0]} ${b.name}: ${b.lessons[0]}`,
    deeper: [`${a.name}: ${a.legacy}`, `${b.name}: ${b.legacy}`],
    sources: dedupeSources([...a.sources, ...b.sources]).slice(0, 4),
    followUps: [
      `Why did ${a.name} ${a.status === 'fallen' ? 'fail' : 'grow'}?`,
      `What lessons did ${b.name} leave?`,
      `What did ${a.name} invent?`,
    ],
    links: [
      { label: `Open the ${a.name} story`, path: `/brand/${a.slug}` },
      { label: `Open the ${b.name} story`, path: `/brand/${b.slug}` },
    ],
    scope: 'compare',
    brandSlug: a.slug,
  };
}

function archiveFallback(q: string): ResearchAnswer {
  const stop = new Set([
    'the', 'and', 'for', 'with', 'that', 'this', 'what', 'why', 'how', 'did', 'does', 'was', 'were', 'are', 'is', 'about', 'from', 'have', 'has', 'had', 'can', 'could', 'would', 'should', 'tell', 'me', 'of', 'in', 'on', 'to', 'a', 'an', 'which', 'who', 'when', 'where', 'company', 'companies', 'brand', 'brands', 'business',
  ]);
  const tokens = normalizeText(q).split(/[^a-z0-9$]+/).filter((w) => w.length > 2 && !stop.has(w));
  type Hit = { score: number; line: string; path: string; label: string; brandSlug?: string };
  const hits: Hit[] = [];
  for (const brand of BRANDS) {
    for (const e of brand.timeline) {
      const hay = normalizeText(`${e.title} ${e.text} ${brand.name} ${e.category}`);
      const score = tokens.filter((t) => hay.includes(t)).length;
      if (score > 0) hits.push({ score: score + e.importance * 0.2, line: `${e.year} — ${e.title} (${brand.name}). ${e.text}`, path: `/brand/${brand.slug}#${e.id}`, label: `${e.year} — ${e.title}`, brandSlug: brand.slug });
    }
    for (const ch of brand.chapters) {
      const hay = normalizeText(`${ch.title} ${ch.body.join(' ')}`);
      const score = tokens.filter((t) => hay.includes(t)).length;
      if (score > 0) hits.push({ score: score - 0.3, line: `${brand.name} — Chapter ${ch.number}: ${ch.title}. ${ch.simple ?? ''}`, path: `/brand/${brand.slug}#chapter-${ch.id}`, label: `${brand.name}: ${ch.title}`, brandSlug: brand.slug });
    }
  }
  for (const story of storySlugs()) {
    const hay = normalizeText(`${story.title} ${story.standfirst}`);
    const score = tokens.filter((t) => hay.includes(t)).length;
    if (score > 0) hits.push({ score, line: `Case study: ${story.title}. ${story.standfirst}`, path: `/stories/${story.slug}`, label: story.title });
  }
  for (const o of OBJECTS) {
    const hay = normalizeText(`${o.name} ${o.label} ${o.text}`);
    const score = tokens.filter((t) => hay.includes(t)).length;
    if (score > 0) hits.push({ score: score - 0.2, line: `Object: ${o.name} (${o.year}). ${o.label}.`, path: `/objects#${o.id}`, label: o.name, brandSlug: o.brandSlug });
  }
  hits.sort((a, b) => b.score - a.score);
  const top = hits.slice(0, 3);
  const brand = top[0]?.brandSlug ? brandBySlug(top[0].brandSlug) : undefined;
  return {
    title: 'Related records in the archive',
    brief: top.length
      ? 'I could not tie that question to one company. Here are the closest records in the archive.'
      : 'I could not find a matching record in the archive. Try naming a company, a founder or a product.',
    lead: top.length
      ? 'I could not match a specific company in that question. Here is what the archive holds that seems closest. For a sharper answer, name a company, a founder or a product — for example, “Why did Kodak fail?”'
      : 'The Brandora Researcher answers from a fixed archive of nine brand journeys. It works best with a company name, a founder, a product or a year. Try one of the suggested questions below.',
    verified: top.map((h) => h.line),
    interpretation:
      'Interpretation: the archive is a collection of specific stories, not a general encyclopedia. A more specific question gives a more useful answer.',
    sources: brand ? dedupeSources(brand.sources).slice(0, 2) : [],
    followUps: SUGGESTED_QUESTIONS.slice(0, 3),
    links: top.map((h) => ({ label: h.label, path: h.path })),
    scope: 'archive',
    brandSlug: brand?.slug,
  };
}

function storySlugs() {
  return BRANDS.map((b) => b.storySlug)
    .filter((s): s is string => Boolean(s))
    .map((s) => storyBySlug(s))
    .filter((s): s is NonNullable<typeof s> => Boolean(s));
}

export function answerQuestion(question: string): ResearchAnswer {
  const q = normalizeText(question);
  const brandMatches = findBrands(q);
  const founder = findFounder(q);

  if (founder) {
    const brand = brandBySlug(founder.brandSlugs[0]);
    const intent = detectIntent(q, brandMatches.length);
    return founderAnswer(founder, q, brand, intent);
  }

  if (brandMatches.length >= 2) {
    const [a, b] = brandMatches;
    if (a.slug !== b.slug) return compareAnswer(a, b);
  }

  if (brandMatches.length === 1) {
    const brand = brandMatches[0];
    const intent = detectIntent(q, 1);
    return brandAnswer(brand, intent);
  }

  return archiveFallback(question);
}
