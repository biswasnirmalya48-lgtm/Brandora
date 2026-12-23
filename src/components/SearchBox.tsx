import { useDeferredValue, useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { searchArchive, type SearchResult } from '../lib/archive';
import { imgSrc, imgSrcSet } from '../data/images';
import { Icon } from './Icon';
import { Modal } from './Modal';

const QUICK_LINKS = [
  { label: 'Why did Kodak fail?', q: 'Kodak failure' },
  { label: 'The iPhone', q: 'iPhone' },
  { label: 'Henry Ford', q: 'Henry Ford' },
  { label: 'Blockbuster', q: 'Blockbuster' },
  { label: '1979', q: '1979' },
];

function ResultRow({ result, onPick }: { result: SearchResult; onPick: (result: SearchResult) => void }) {
  return (
    <li>
      <button type="button" className="search-result" onClick={() => onPick(result)}>
        {result.image ? (
          <img className="search-result__thumb" src={imgSrc(result.image, 480)} srcSet={imgSrcSet(result.image)} sizes="68px" alt="" width={64} height={48} loading="lazy" decoding="async" />
        ) : (
          <span className="search-result__thumb search-result__thumb--icon">
            <Icon name="book" size={20} />
          </span>
        )}
        <span className="search-result__body">
          <span className="search-result__type">{result.typeLabel}</span>
          <span className="search-result__title">{result.title}</span>
          <span className="search-result__sub">{result.subtitle}</span>
        </span>
        <Icon name="arrowRight" size={18} className="search-result__arrow" />
      </button>
    </li>
  );
}

/** The large search bar on the homepage, with live suggestions. */
export function HeroSearch() {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const deferred = useDeferredValue(q);
  const navigate = useNavigate();
  const inputId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const results = deferred.trim().length > 1 ? searchArchive(deferred, 6) : [];

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (boxRef.current && !boxRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, []);

  const go = (path: string) => {
    setOpen(false);
    setQ('');
    navigate(path);
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const query = q.trim();
    if (!query) return;
    go(`/explore?q=${encodeURIComponent(query)}`);
  };

  return (
    <div className="hero-search" ref={boxRef}>
      <form className="hero-search__form" role="search" onSubmit={submit}>
        <label htmlFor={inputId} className="sr-only">
          Search brands, founders, products and milestones
        </label>
        <span className="hero-search__icon" aria-hidden="true">
          <Icon name="search" size={24} />
        </span>
        <input
          id={inputId}
          className="hero-search__input"
          type="search"
          value={q}
          onChange={(event) => {
            setQ(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setOpen(false);
          }}
          placeholder="Search a brand, founder, product or year…"
          autoComplete="off"
          role="combobox"
          aria-expanded={open && results.length > 0}
          aria-controls="hero-search-results"
        />
        <button type="submit" className="btn btn--primary hero-search__submit">
          <span>Search the archive</span>
          <Icon name="arrowRight" size={18} />
        </button>
      </form>

      {open && deferred.trim().length > 1 && (
        <div className="search-pop" id="hero-search-results">
          {results.length > 0 ? (
            <>
              <p className="search-pop__label">Suggestions</p>
              <ul className="search-list">
                {results.map((result) => (
                  <ResultRow key={`${result.type}-${result.path}`} result={result} onPick={(r) => go(r.path)} />
                ))}
              </ul>
              <button type="button" className="search-pop__all" onClick={() => go(`/explore?q=${encodeURIComponent(deferred.trim())}`)}>
                See all results for “{deferred.trim()}” <Icon name="arrowRight" size={16} />
              </button>
            </>
          ) : (
            <p className="search-pop__empty">
              No matches yet. Try a brand, a founder or a year — for example “Kodak”, “Ford” or “1979”.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/** The full search dialog that opens from the header on every page. */
export function SearchOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState('');
  const deferred = useDeferredValue(q);
  const navigate = useNavigate();
  const inputId = useId();
  const results = deferred.trim().length > 1 ? searchArchive(deferred, 10) : [];

  useEffect(() => {
    if (open) setQ('');
  }, [open]);

  const go = (path: string) => {
    onClose();
    navigate(path);
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const query = q.trim();
    if (query) go(`/explore?q=${encodeURIComponent(query)}`);
  };

  return (
    <Modal open={open} onClose={onClose} label="Search the archive" className="search-modal">
      <div className="search-overlay">
        <div className="search-overlay__head">
          <p className="eyebrow">Search the archive</p>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close search" data-autofocus>
            <Icon name="close" size={24} />
          </button>
        </div>
        <form className="search-overlay__form" role="search" onSubmit={submit}>
          <label htmlFor={inputId} className="sr-only">
            Search brands, founders, stories and milestones
          </label>
          <span className="search-overlay__icon" aria-hidden="true">
            <Icon name="search" size={26} />
          </span>
          <input
            id={inputId}
            type="search"
            value={q}
            onChange={(event) => setQ(event.target.value)}
            placeholder="Search the museum…"
            autoComplete="off"
            className="search-overlay__input"
          />
          <button type="submit" className="btn btn--primary">
            Search
          </button>
        </form>

        {deferred.trim().length < 2 ? (
          <div className="search-overlay__quick">
            <p className="search-pop__label">Try a question or a name</p>
            <div className="chip-row">
              {QUICK_LINKS.map((item) => (
                <button key={item.q} type="button" className="chip" onClick={() => go(`/explore?q=${encodeURIComponent(item.q)}`)}>
                  {item.label}
                </button>
              ))}
            </div>
            <p className="search-overlay__hint">
              You can also ask the <a href="/researcher" onClick={(e) => { e.preventDefault(); go('/researcher'); }}>Brandora Researcher</a> a full question.
            </p>
          </div>
        ) : results.length > 0 ? (
          <ul className="search-list search-list--overlay">
            {results.map((result) => (
              <ResultRow key={`${result.type}-${result.path}`} result={result} onPick={(r) => go(r.path)} />
            ))}
          </ul>
        ) : (
          <p className="search-pop__empty">
            No matches for “{deferred.trim()}”. Try a brand name, a founder, a product or a year.
          </p>
        )}
      </div>
    </Modal>
  );
}
