import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { SUGGESTED_QUESTIONS, type AnswerMode, type ResearchAnswer } from '../lib/researcher';
import {
  askResearcher,
  fetchResearchHistory,
  getServerStatus,
  type AnswerEngine,
  type HistoryItem,
  type ServerStatus,
} from '../lib/cloud';
import { brandBySlug } from '../data';
import { imgSrc } from '../data/images';
import { Page } from '../components/Page';
import { AnimatedHeading } from '../components/Reveal';
import { Icon } from '../components/Icon';

type Message =
  | { id: number; role: 'user'; text: string }
  | { id: number; role: 'assistant'; answer: ResearchAnswer; engine: AnswerEngine; notice?: string };

function EvidenceBadge({ kind }: { kind: 'verified' | 'interpretation' | 'hypothesis' | 'deeper' }) {
  const map = {
    verified: { icon: 'check' as const, label: 'Verified in the archive' },
    interpretation: { icon: 'book' as const, label: 'Interpretation' },
    hypothesis: { icon: 'sparkle' as const, label: 'Hypothesis — not a fact' },
    deeper: { icon: 'info' as const, label: 'Going deeper' },
  };
  const item = map[kind];
  return (
    <span className={`evidence-badge evidence-badge--${kind}`}>
      <Icon name={item.icon} size={13} /> {item.label}
    </span>
  );
}

function EngineTag({ engine }: { engine: AnswerEngine }) {
  return (
    <span className={`research-engine ${engine === 'ai' ? 'research-engine--ai' : ''}`}>
      <Icon name={engine === 'ai' ? 'sparkle' : 'book'} size={12} />
      {engine === 'ai' ? 'AI-assisted · grounded in the archive' : 'Archive engine'}
    </span>
  );
}

function AnswerLetter({
  answer,
  mode,
  engine,
  notice,
  onAsk,
}: {
  answer: ResearchAnswer;
  mode: AnswerMode;
  engine: AnswerEngine;
  notice?: string;
  onAsk: (question: string) => void;
}) {
  const simple = mode === 'simple';
  const verified = simple ? answer.verified.slice(0, 2) : answer.verified;
  const cardBrand = answer.card ? brandBySlug(answer.card.brandSlug) : undefined;

  return (
    <article className="research-letter">
      <header className="research-letter__head">
        <span className="research-letter__seal" aria-hidden="true">
          <Icon name="landmark" size={18} />
        </span>
        <div>
          <p className="eyebrow">The Researcher answers</p>
          <h3 className="research-letter__title">{answer.title}</h3>
          <EngineTag engine={engine} />
        </div>
      </header>

      {notice && (
        <p className="research-notice" role="status">
          <Icon name="info" size={16} /> {notice}
        </p>
      )}

      <p className="research-letter__lead">{simple ? answer.brief : answer.lead}</p>

      {verified.length > 0 && (
        <section className="research-block" aria-label="Verified in the archive">
          <h4 className="research-block__heading">
            <EvidenceBadge kind="verified" />
          </h4>
          <ul className="research-facts">
            {verified.map((line, index) => (
              <li key={index}>{line}</li>
            ))}
          </ul>
          {simple && answer.verified.length > verified.length && (
            <p className="research-hint">
              Advanced mode shows {answer.verified.length - verified.length} more archive{' '}
              {answer.verified.length - verified.length === 1 ? 'record' : 'records'}.
            </p>
          )}
        </section>
      )}

      {!simple && answer.interpretation && (
        <section className="research-block" aria-label="Interpretation">
          <h4 className="research-block__heading">
            <EvidenceBadge kind="interpretation" />
          </h4>
          <p>{answer.interpretation.replace(/^Interpretation:\s*/i, '')}</p>
        </section>
      )}

      {answer.hypothesis && (
        <section className="research-block research-block--hypothesis" aria-label="Hypothetical scenario">
          <h4 className="research-block__heading">
            <EvidenceBadge kind="hypothesis" />
          </h4>
          <p>{answer.hypothesis}</p>
        </section>
      )}

      {!simple && answer.deeper && answer.deeper.length > 0 && (
        <section className="research-block" aria-label="Going deeper">
          <h4 className="research-block__heading">
            <EvidenceBadge kind="deeper" />
          </h4>
          {answer.deeper.map((line, index) => (
            <p key={index}>{line}</p>
          ))}
        </section>
      )}

      {simple && !answer.hypothesis && (
        <p className="research-hint">
          Simple mode shows the short answer and two archive records. Choose <strong>Advanced</strong> above for the fuller
          explanation, interpretation and context.
        </p>
      )}

      {answer.card && cardBrand && (
        <aside className="context-card" aria-label="Historical context card">
          <div className="context-card__media">
            <img src={imgSrc(answer.card.image)} alt="" loading="lazy" decoding="async" />
          </div>
          <div className="context-card__body">
            <p className="eyebrow">Context card</p>
            <h4 className="context-card__title">{answer.card.title}</h4>
            <p className="context-card__sub">{answer.card.subtitle}</p>
            <dl className="context-card__facts">
              {answer.card.facts.map((fact) => (
                <div key={fact.label}>
                  <dt>{fact.label}</dt>
                  <dd>{fact.value}</dd>
                </div>
              ))}
            </dl>
            <Link to={`/brand/${answer.card.brandSlug}`} className="text-link">
              Open the full story <Icon name="arrowRight" size={16} />
            </Link>
          </div>
        </aside>
      )}

      {answer.links && answer.links.length > 0 && (
        <div className="research-links">
          {answer.links.map((link) => (
            <Link key={link.path + link.label} to={link.path} className="research-link">
              <Icon name="arrowRight" size={15} /> {link.label}
            </Link>
          ))}
        </div>
      )}

      {answer.sources.length > 0 && (
        <section className="research-sources" aria-label="Sources">
          <h4 className="research-block__heading">
            <span className="research-label">Sources</span>
          </h4>
          <ul className="sources-list">
            {answer.sources.map((source) => (
              <li key={source.url}>
                <a href={source.url} target="_blank" rel="noreferrer noopener">
                  {source.label} <Icon name="external" size={13} className="inline-icon" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {answer.followUps.length > 0 && (
        <div className="research-followups">
          <p className="eyebrow">Ask a follow-up</p>
          <div className="chip-row">
            {answer.followUps.map((question) => (
              <button key={question} type="button" className="chip chip--question" onClick={() => onAsk(question)}>
                {question} <Icon name="arrowRight" size={14} />
              </button>
            ))}
          </div>
        </div>
      )}
    </article>
  );
}

export function ResearcherPage() {
  const [mode, setMode] = useState<AnswerMode>('simple');
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [pending, setPending] = useState(false);
  const [pendingQuestion, setPendingQuestion] = useState('');
  const [status, setStatus] = useState<ServerStatus | null | undefined>(undefined);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const idRef = useRef(0);
  const endRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    let cancelled = false;
    getServerStatus().then((result) => {
      if (!cancelled) setStatus(result);
    });
    fetchResearchHistory(6).then((items) => {
      if (!cancelled) setHistory(items);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const scrollToEnd = () => {
    window.setTimeout(() => endRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'end' }), 80);
  };

  const ask = async (raw: string) => {
    const question = raw.trim();
    if (!question || pending) return;
    setInput('');
    setMessages((prev) => [...prev, { id: ++idRef.current, role: 'user', text: question }]);
    setPendingQuestion(question);
    setPending(true);
    scrollToEnd();

    const result = await askResearcher(question, mode);
    setMessages((prev) => [
      ...prev,
      { id: ++idRef.current, role: 'assistant', answer: result.answer, engine: result.engine, notice: result.notice },
    ]);
    setPending(false);
    setPendingQuestion('');
    setHistory((prev) =>
      [
        { id: Date.now(), question, mode, engine: result.engine, createdAt: new Date().toISOString() },
        ...prev.filter((item) => item.question !== question),
      ].slice(0, 6),
    );
    scrollToEnd();
  };

  const newConversation = () => {
    setMessages([]);
    setPending(false);
    setPendingQuestion('');
    setInput('');
    fetchResearchHistory(6).then(setHistory);
  };

  const aiOn = Boolean(status?.ai);
  const dbOn = Boolean(status?.databaseOk);

  return (
    <Page className="researcher-page">
      <header className="page-hero page-hero--researcher">
        <div className="container page-hero__inner">
          <p className="eyebrow">The research desk</p>
          <AnimatedHeading as="h1" text="Ask the archive" className="page-hero__title" />
          <p className="page-hero__lede">
            A research assistant for business history. Ask about a company, a founder, a product or a decision. Every answer comes
            from the Brandora archive, with its sources, and separates verified facts from interpretation and hypothesis.
            {aiOn && ' An AI assistant writes the explanation from the archive records.'}
          </p>
          <div className="evidence-legend" aria-label="How to read an answer">
            <div className="evidence-legend__item">
              <EvidenceBadge kind="verified" />
              <p>Facts and dates recorded in the archive, with a source you can open.</p>
            </div>
            <div className="evidence-legend__item">
              <EvidenceBadge kind="interpretation" />
              <p>A reading of the evidence. Reasonable people may read it differently.</p>
            </div>
            <div className="evidence-legend__item">
              <EvidenceBadge kind="hypothesis" />
              <p>An imagined alternative. It is clearly labelled and cannot be proved.</p>
            </div>
          </div>
        </div>
      </header>

      <section className="section section--paper researcher-section" aria-label="Research desk">
        <div className="container container--narrow">
          <div className="research-desk">
            <div className="research-desk__bar">
              <div className="research-desk__mode">
                <span className="filter-group__label" id="mode-label">
                  Explanation style
                </span>
                <div className="segmented" role="group" aria-labelledby="mode-label">
                  <button
                    type="button"
                    className={`segmented__btn ${mode === 'simple' ? 'is-active' : ''}`}
                    aria-pressed={mode === 'simple'}
                    onClick={() => setMode('simple')}
                  >
                    <span className="segmented__title">Simple</span>
                    <span className="segmented__hint">Short and clear</span>
                  </button>
                  <button
                    type="button"
                    className={`segmented__btn ${mode === 'advanced' ? 'is-active' : ''}`}
                    aria-pressed={mode === 'advanced'}
                    onClick={() => setMode('advanced')}
                  >
                    <span className="segmented__title">Advanced</span>
                    <span className="segmented__hint">Fuller detail</span>
                  </button>
                </div>
              </div>
              {messages.length > 0 && (
                <button type="button" className="btn btn--ghost btn--small" onClick={newConversation}>
                  <Icon name="close" size={16} /> New conversation
                </button>
              )}
            </div>

            {messages.length === 0 && !pending ? (
              <div className="research-welcome">
                <p className="research-welcome__kicker">From the archivist’s desk</p>
                <h2 className="research-welcome__title">What would you like to understand?</h2>
                <p className="research-welcome__text">
                  Good questions name a company, a person or a moment. You can ask “why”, “how”, “what if” or “compare”. The
                  Researcher will show you the archive records behind its answer, and it will tell you when it is offering an
                  interpretation rather than a fact.
                </p>
                <p className="eyebrow research-welcome__label">Suggested questions</p>
                <div className="research-suggestions">
                  {SUGGESTED_QUESTIONS.map((question) => (
                    <button key={question} type="button" className="research-suggestion" onClick={() => ask(question)}>
                      <span>{question}</span>
                      <Icon name="arrowRight" size={17} />
                    </button>
                  ))}
                </div>
                {history.length > 0 && (
                  <div className="research-recent">
                    <p className="eyebrow research-welcome__label">Your recent questions</p>
                    <div className="research-recent__list">
                      {history.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          className="research-recent__item"
                          onClick={() => ask(item.question)}
                          aria-label={`Ask again: ${item.question}`}
                        >
                          <Icon name="book" size={15} />
                          <span>{item.question}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <ol className="research-thread">
                {messages.map((message) =>
                  message.role === 'user' ? (
                    <li key={message.id} className="research-msg research-msg--user">
                      <span className="research-msg__who">You asked</span>
                      <p>{message.text}</p>
                    </li>
                  ) : (
                    <motion.li
                      key={message.id}
                      className="research-msg research-msg--assistant"
                      initial={reduce ? false : { opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <AnswerLetter
                        answer={message.answer}
                        mode={mode}
                        engine={message.engine}
                        notice={message.notice}
                        onAsk={ask}
                      />
                    </motion.li>
                  ),
                )}
                {pending && (
                  <li className="research-msg research-msg--assistant">
                    <div className="research-thinking" role="status">
                      <span className="research-thinking__dots" aria-hidden="true">
                        <span />
                        <span />
                        <span />
                      </span>
                      <span>
                        {aiOn ? 'Reading the archive' : 'Searching the archive'} for “{pendingQuestion}”…
                        <small>
                          {aiOn
                            ? 'The AI assistant is writing the explanation from the archive records.'
                            : 'Simple mode is '}
                          {!aiOn && `${mode === 'simple' ? 'on' : 'off'}. You can change the style at any time.`}
                        </small>
                      </span>
                    </div>
                  </li>
                )}
              </ol>
            )}
            <div ref={endRef} />

            <form
              className="research-composer"
              onSubmit={(event) => {
                event.preventDefault();
                ask(input);
              }}
            >
              <label htmlFor="researcher-input" className="sr-only">
                Ask the Brandora Researcher a question
              </label>
              <textarea
                id="researcher-input"
                className="research-composer__input"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    ask(input);
                  }
                }}
                placeholder="Ask about a company, a founder, a product or a decision…"
                rows={2}
              />
              <button type="submit" className="btn btn--primary research-composer__send" disabled={pending || input.trim().length === 0}>
                <Icon name="send" size={18} /> <span>Ask</span>
              </button>
            </form>
            <p className="research-composer__hint">
              Press Enter to send, Shift + Enter for a new line. Answers are limited to the nine brand journeys in this archive.
              {dbOn && ' Your questions are saved to your reading history on this device.'}
            </p>
          </div>

          <div className="research-note">
            <Icon name="info" size={20} />
            <div>
              <h2>How this Researcher works</h2>
              {aiOn ? (
                <p>
                  The Researcher reads the same archive you can read on this site: the brand journeys, founder profiles, case
                  studies, timelines and sources. The archive engine first gathers the records that match your question. An AI
                  assistant{status?.model ? ` (${status.model})` : ''} then writes the explanation from those records only,
                  following strict instructions not to add facts of its own. Verified facts, dates, sources and links always
                  come from the archive. The AI can still miss the point of an unusual question, so always check the linked
                  sources.
                </p>
              ) : (
                <p>
                  The Researcher is not a general chatbot and it does not search the live internet. It reads the same archive you
                  can read on this site: the brand journeys, founder profiles, case studies, timelines and sources. It matches
                  your question to those records and presents them in three layers: <strong>verified</strong> archive records,{' '}
                  <strong>interpretation</strong> drawn from the lessons in the archive, and <strong>hypothesis</strong> for
                  “what if” questions. It can miss the point of an unusual question, so always check the linked sources.
                  {status !== undefined && ' No AI key is configured on this server, so answers come from the archive engine.'}
                </p>
              )}
            </div>
          </div>
        </div>
      </section>
    </Page>
  );
}
