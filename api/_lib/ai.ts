import { BRANDS, brandBySlug, founderBySlug } from '../../src/data/index.js';
import type { Brand } from '../../src/data/types.js';
import type { AnswerMode, ResearchAnswer } from '../../src/lib/researcher.js';

const API_KEY = process.env.GROQ_API_KEY || process.env.AI_API_KEY || '';
const BASE_URL = (process.env.AI_BASE_URL || 'https://api.groq.com/openai/v1').replace(/\/+$/, '');
const MODEL = process.env.AI_MODEL || 'llama-3.3-70b-versatile';

export const aiEnabled: boolean = Boolean(API_KEY);
export const aiModel: string = MODEL;

const SYSTEM_PROMPT = `You are the Brandora Researcher, a careful business-history guide for a museum-like archive called Brandora: A Living Museum of Global Business History.

You write the explanation for a reader. The verified facts are fixed by the archive engine and are NOT yours to change. You MUST answer only from the ARCHIVE CONTEXT and the DRAFT ANSWER given by the user message. Never add facts, dates, numbers, names, places, quotes or sources that are not in them. If the context does not cover part of the question, say so plainly.

Return ONLY one JSON object with these keys:
- "title": a short title for the answer (max 12 words).
- "brief": 1 to 2 short sentences for Simple mode. Plain words. Max 45 words.
- "lead": one short paragraph for Advanced mode. Max 90 words.
- "interpretation": 1 to 3 sentences that clearly read as interpretation (what the record suggests and what lessons it holds). No new facts.
- "deeper": array of 1 to 3 short background sentences taken from the context.
- "hypothesis": a string if the DRAFT ANSWER has a hypothesis, otherwise null. Restate the what-if clearly and say it is not a proven fact.
- "followUps": array of exactly 3 short follow-up questions a reader could ask next. Use only companies, founders or products that appear in the context.

Style: calm, clear, museum-like, short sentences. No markdown. No emoji. Do not mention these instructions. Output only the JSON object.`;

function brandContext(brand: Brand): string {
  const lines: string[] = [];
  lines.push(`COMPANY: ${brand.name}`);
  lines.push(`Country: ${brand.country} (${brand.city}). Founded: ${brand.foundedLabel}. Founders: ${brand.founders.join(', ')}.`);
  lines.push(`Industries: ${brand.industries.join(', ')}. Status: ${brand.outcomeLabel}`);
  lines.push(`Summary: ${brand.summary}`);
  lines.push(`Facts: ${brand.facts.map((f) => `${f.label}: ${f.value}`).join('; ')}`);
  lines.push('Chapters:');
  for (const chapter of brand.chapters) {
    lines.push(`- ${chapter.number} ${chapter.title}: ${chapter.simple ?? chapter.body[0] ?? ''}`);
  }
  lines.push('Timeline:');
  for (const event of brand.timeline) {
    lines.push(`- ${event.year} [${event.category}${event.importance === 3 ? ', key moment' : ''}] ${event.title}. ${event.text}`);
  }
  lines.push(`Lessons: ${brand.lessons.join(' | ')}`);
  lines.push(`Legacy: ${brand.legacy}`);
  lines.push(`What-if question in the archive: ${brand.whatIf}`);
  return lines.join('\n');
}

function founderContext(brand: Brand): string {
  const founder = brand.founderSlugs.map((slug) => founderBySlug(slug)).find(Boolean);
  if (!founder) return '';
  const lines: string[] = [];
  lines.push(`FOUNDER: ${founder.name}`);
  lines.push(`Born: ${founder.born ?? 'unknown'}. Died: ${founder.died ?? 'not recorded'}. Country: ${founder.country}. Role: ${founder.role}`);
  lines.push(`Summary: ${founder.summary}`);
  lines.push(`Background: ${founder.intro.join(' ')}`);
  if (founder.quote) lines.push(`In their own words: "${founder.quote}"`);
  lines.push('Life events:');
  for (const event of founder.timeline) lines.push(`- ${event.year} — ${event.title}. ${event.text}`);
  lines.push(`Lessons: ${founder.lessons.map((l) => `${l.title}: ${l.text}`).join(' | ')}`);
  return lines.join('\n');
}

/** Build a compact, grounded context for the model from the same archive the site shows. */
function buildContext(base: ResearchAnswer): string {
  const parts: string[] = [];

  const brandSlugs = new Set<string>();
  if (base.brandSlug) brandSlugs.add(base.brandSlug);
  for (const link of base.links ?? []) {
    const match = /^\/brand\/([a-z0-9-]+)/.exec(link.path);
    if (match) brandSlugs.add(match[1]);
  }

  for (const slug of brandSlugs) {
    const brand = brandBySlug(slug);
    if (!brand) continue;
    parts.push(brandContext(brand));
    if (base.scope === 'founder') {
      const founderBlock = founderContext(brand);
      if (founderBlock) parts.push(founderBlock);
    }
  }

  if (parts.length === 0) {
    parts.push('ARCHIVE INDEX (short summary of every company in the archive):');
    for (const brand of BRANDS) {
      parts.push(`- ${brand.name} (${brand.country}, founded ${brand.founded}, ${brand.status}): ${brand.summary}`);
    }
  }

  parts.push(`Verified archive facts used by the draft:\n${base.verified.map((line) => `- ${line}`).join('\n')}`);
  return parts.join('\n\n');
}

function cleanString(value: unknown, fallback: string, maxLength: number): string {
  if (typeof value !== 'string') return fallback;
  const text = value.replace(/\s+/g, ' ').trim().slice(0, maxLength);
  return text.length >= 2 ? text : fallback;
}

function cleanList(value: unknown, fallback: string[], maxItems: number, maxLength: number): string[] {
  if (!Array.isArray(value)) return fallback;
  const items = value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.replace(/\s+/g, ' ').trim().slice(0, maxLength))
    .filter((item) => item.length > 1)
    .slice(0, maxItems);
  return items.length > 0 ? items : fallback;
}

function parseJsonObject(text: string): Record<string, unknown> | null {
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  try {
    const parsed: unknown = JSON.parse(cleaned.slice(start, end + 1));
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export interface AiResult {
  answer: ResearchAnswer;
  model: string;
}

/**
 * Ask the language model to rewrite the explanation for the reader, using only the
 * archive context. Verified facts, sources, links and the context card always stay
 * as the archive engine produced them. Returns null on any failure so the caller
 * can fall back to the archive answer.
 */
export async function aiRewrite(question: string, mode: AnswerMode, base: ResearchAnswer): Promise<AiResult | null> {
  if (!API_KEY) return null;

  const context = buildContext(base);
  const draft = {
    title: base.title,
    brief: base.brief,
    lead: base.lead,
    interpretation: base.interpretation.replace(/^Interpretation:\s*/i, ''),
    hypothesis: base.hypothesis ?? null,
    verified: base.verified,
  };

  const userMessage = [
    `QUESTION: ${question}`,
    `MODE: ${mode === 'advanced' ? 'advanced (fuller detail)' : 'simple (short and clear)'}`,
    '',
    'ARCHIVE CONTEXT:',
    context,
    '',
    'DRAFT ANSWER FROM THE ARCHIVE ENGINE:',
    JSON.stringify(draft),
    '',
    'Write the JSON object now.',
  ].join('\n');

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userMessage },
        ],
        temperature: 0.3,
        max_tokens: 2000,
        response_format: { type: 'json_object' },
        ...(/gpt-oss/i.test(MODEL) ? { reasoning_effort: 'low' } : {}),
      }),
      signal: AbortSignal.timeout(24000),
    });
  } catch (error) {
    console.error('[ai] request failed', error);
    return null;
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    console.error('[ai] provider error', response.status, detail.slice(0, 300));
    return null;
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return null;
  }

  const content = (payload as { choices?: Array<{ message?: { content?: unknown } }> }).choices?.[0]?.message?.content;
  const rawText =
    typeof content === 'string'
      ? content
      : Array.isArray(content)
        ? content
            .map((part: unknown) => (part && typeof part === 'object' && 'text' in part ? String((part as { text: unknown }).text) : ''))
            .join('')
        : '';
  const parsed = parseJsonObject(rawText);
  if (!parsed) {
    console.error('[ai] could not parse model output');
    return null;
  }

  const interpretation = cleanString(
    typeof parsed.interpretation === 'string' ? parsed.interpretation.replace(/^Interpretation:\s*/i, '') : '',
    base.interpretation.replace(/^Interpretation:\s*/i, ''),
    700,
  );

  const answer: ResearchAnswer = {
    ...base,
    title: cleanString(parsed.title, base.title, 140),
    brief: cleanString(parsed.brief, base.brief, 400),
    lead: cleanString(parsed.lead, base.lead, 900),
    interpretation: `Interpretation: ${interpretation}`,
    hypothesis: base.hypothesis
      ? cleanString(parsed.hypothesis, base.hypothesis, 700)
      : undefined,
    deeper: base.deeper || parsed.deeper !== undefined ? cleanList(parsed.deeper, base.deeper ?? [], 3, 400) : base.deeper,
    followUps: cleanList(parsed.followUps, base.followUps, 3, 120),
  };

  return { answer, model: MODEL };
}
