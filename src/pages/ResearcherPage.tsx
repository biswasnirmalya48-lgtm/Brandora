import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { SUGGESTED_QUESTIONS, type ResearchAnswer } from '../lib/researcher';
import {
  askResearcher,
  fetchResearchHistory,
  getServerStatus,
  type AnswerEngine,
  type HistoryItem,
  type ServerStatus,
} from '../lib/cloud';
import { Page } from '../components/Page';
import { AnimatedHeading } from '../components/Reveal';
import { Icon } from '../components/Icon';
import { NextLink } from '../components/NextLink';

const MODE = 'simple' as const;
const EXAMPLES = SUGGESTED_QUESTIONS.slice(0, 3);

type Message =
  | { id: number; role: 'user'; text: string }
  | { id: number; role: 'assistant'; answer: ResearchAnswer; engine: AnswerEngine; notice?: string };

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
  engine,
  notice,
  onAsk,
}: {
  answer: ResearchAnswer;
  engine: AnswerEngine;
  notice?: string;
  onAsk: (question: string) => void;
}) {
  const facts = answer.verified.slice(0, 3);

  return (
    <article className="research-letter">
      <header className="research-letter__head">
        <span className="research-letter__seal" aria-hidden="true">
          <Icon name="landmark" size={18} />
        </span>
        <div>
          <p className="eyebrow">The answer</p>
          <h3 className="research-letter__title">{answer.title}</h3>
          <EngineTag engine={engine} />
        </div>
      </header>

      {notice && (
        <p className="research-notice" role="status">
          <Icon name="info" size={16} /> {notice}
        </p>
      )}

      <p className="research-letter__lead">{answer.lead}</p>

      {facts.length > 0 && (
        <section className="research-block" aria-label="Verified in the archive">
          <h4 className="research-block__heading">
            <span className="research-label">Verified in the archive</span>
          </h4>
          <ul className="research-facts">
            {facts.map((line, index) => (
              <li key={index}>{line}</li>
            ))}
          </ul>
        </section>
      )}

      {answer.hypothesis && (
        <section className="research-block research-block--hypothesis" aria-label="Hypothesis">
          <h4 className="research-block__heading">
            <span className="research-label">Hypothesis — not a fact</span>
          </h4>
          <p>{answer.hypothesis}</p>
        </section>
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
            {answer.sources.slice(0, 3).map((source) => (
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
            {answer.followUps.slice(0, 2).map((question) => (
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

    const result = await askResearcher(question, MODE);
    setMessages((prev) => [
      ...prev,
      { id: ++idRef.current, role: 'assistant', answer: result.answer, engine: result.engine, notice: result.notice },
    ]);
    setPending(false);
    setPendingQuestion('');
    setHistory((prev) =>
      [
        { id: Date.now(), question, mode: MODE, engine: result.engine, createdAt: new Date().toISOString() },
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
          <p className="eyebrow">Ask</p>
          <AnimatedHeading as="h1" text="Ask the archive" className="page-hero__title" />
          <p className="page-hero__lede">Ask about a company, founder or decision. Answers come from the archive, with links.</p>
        </div>
      </header>

      <section className="section section--paper researcher-section" aria-label="Ask the archive">
        <div className="container container--narrow">
          <div className="research-desk">
            {messages.length > 0 && (
              <div className="research-desk__bar">
                <button type="button" className="btn btn--ghost btn--small" onClick={newConversation}>
                  <Icon name="close" size={16} /> New question
                </button>
              </div>
            )}

            {messages.length === 0 && !pending ? (
              <div className="research-welcome">
                <h2 className="research-welcome__title">What do you want to know?</h2>
                <p className="research-welcome__text">Pick a question below, or type your own.</p>
                <div className="research-suggestions">
                  {EXAMPLES.map((question) => (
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
                      {history.slice(0, 3).map((item) => (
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
                      <AnswerLetter answer={message.answer} engine={message.engine} notice={message.notice} onAsk={ask} />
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
              Answers come from the nine brand journeys in this archive.
              {dbOn && ' Your questions are saved on this device.'}
            </p>
          </div>
        </div>
      </section>

      <NextLink to="/explore" label="Explore the brands" />
    </Page>
  );
}
