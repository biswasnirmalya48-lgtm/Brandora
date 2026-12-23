import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useReducedMotion } from 'framer-motion';
import { usePrefs, type ReadMode, type TextScale } from '../lib/settings';
import type { BookmarkInput } from '../lib/settings';
import { BookmarkButton } from './BookmarkButton';
import { Icon } from './Icon';
import { Modal } from './Modal';

export interface ReadingChapter {
  id: string;
  number: string;
  title: string;
}

interface ReadingBarProps {
  bookmark: BookmarkInput;
  back: { label: string; to: string };
  chapters?: ReadingChapter[];
  getSpeechText?: () => string;
}

const TEXT_OPTIONS: { value: TextScale; label: string; sample: string; size: string }[] = [
  { value: 'sm', label: 'Smaller', sample: 'Aa', size: '0.95rem' },
  { value: 'md', label: 'Standard', sample: 'Aa', size: '1.1rem' },
  { value: 'lg', label: 'Large', sample: 'Aa', size: '1.3rem' },
  { value: 'xl', label: 'Largest', sample: 'Aa', size: '1.55rem' },
];

const MODE_OPTIONS: { value: ReadMode; label: string; hint: string; icon: 'sun' | 'moon' }[] = [
  { value: 'paper', label: 'Paper', hint: 'Warm and light', icon: 'sun' },
  { value: 'dark', label: 'Dark', hint: 'Dim and calm', icon: 'moon' },
];

/**
 * Sticky reading toolbar for brand journeys, founder profiles and case studies.
 * Provides: reading progress, chapter jump list, text size, paper/dark reading
 * mode, easy-read summaries, bookmarking and read-aloud.
 */
export function ReadingBar({ bookmark, back, chapters, getSpeechText }: ReadingBarProps) {
  const reduce = useReducedMotion();
  const { settings, setSetting } = usePrefs();
  const [progress, setProgress] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [chaptersOpen, setChaptersOpen] = useState(false);
  const [speech, setSpeech] = useState<'idle' | 'speaking' | 'paused'>('idle');
  const [notice, setNotice] = useState('');
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      setProgress(max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0);
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (supported) window.speechSynthesis.cancel();
    };
  }, [supported]);

  const stopSpeech = useCallback(() => {
    if (supported) window.speechSynthesis.cancel();
    setSpeech('idle');
  }, [supported]);

  const startSpeech = () => {
    if (!supported) {
      setNotice('Read aloud is not supported in this browser. Try a recent version of Chrome, Edge or Safari.');
      return;
    }
    const text = getSpeechText?.().trim();
    if (!text) {
      setNotice('Open a chapter first, then press Read aloud.');
      return;
    }
    setNotice('');
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-GB';
    utterance.rate = 0.94;
    utterance.pitch = 1;
    utterance.onend = () => setSpeech('idle');
    utterance.onerror = () => setSpeech('idle');
    setSpeech('speaking');
    window.speechSynthesis.speak(utterance);
  };

  const pauseSpeech = () => {
    if (!supported) return;
    window.speechSynthesis.pause();
    setSpeech('paused');
  };

  const resumeSpeech = () => {
    if (!supported) return;
    window.speechSynthesis.resume();
    setSpeech('speaking');
  };

  const goToChapter = (id: string) => {
    setChaptersOpen(false);
    window.setTimeout(() => {
      const el = document.getElementById(`chapter-${id}`);
      if (el) el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    }, 90);
  };

  const percent = Math.round(progress * 100);

  return (
    <>
      <div className="reading-progress" aria-hidden="true">
        <span style={{ transform: `scaleX(${progress})` }} />
      </div>

      <div className="reading-bar" role="region" aria-label="Reading tools">
        <div className="container reading-bar__inner">
          <Link to={back.to} className="reading-bar__back">
            <Icon name="arrowLeft" size={18} />
            <span>{back.label}</span>
          </Link>

          <div className="reading-bar__tools">
            {chapters && chapters.length > 0 && (
              <button type="button" className="tool-btn" onClick={() => setChaptersOpen(true)} aria-haspopup="dialog">
                <Icon name="book" size={18} />
                <span>Chapters</span>
              </button>
            )}
            <button type="button" className="tool-btn" onClick={() => setSettingsOpen(true)} aria-haspopup="dialog">
              <span className="tool-btn__aa" aria-hidden="true">
                Aa
              </span>
              <span>Reading settings</span>
            </button>
            <BookmarkButton item={bookmark} variant="bar" />
            {supported ? (
              speech === 'idle' ? (
                <button type="button" className="tool-btn" onClick={startSpeech}>
                  <Icon name="volume" size={18} />
                  <span>Read aloud</span>
                </button>
              ) : (
                <>
                  {speech === 'speaking' ? (
                    <button type="button" className="tool-btn is-active" onClick={pauseSpeech}>
                      <Icon name="pause" size={18} />
                      <span>Pause</span>
                    </button>
                  ) : (
                    <button type="button" className="tool-btn is-active" onClick={resumeSpeech}>
                      <Icon name="play" size={18} />
                      <span>Resume</span>
                    </button>
                  )}
                  <button type="button" className="tool-btn" onClick={stopSpeech}>
                    <Icon name="stop" size={18} />
                    <span>Stop</span>
                  </button>
                </>
              )
            ) : (
              <button type="button" className="tool-btn" onClick={startSpeech}>
                <Icon name="volume" size={18} />
                <span>Read aloud</span>
              </button>
            )}
            <span className="reading-bar__percent" aria-label={`${percent} per cent read`}>
              {percent}%
            </span>
          </div>
        </div>
        <p className="sr-only" role="status" aria-live="polite">
          {speech === 'speaking' ? 'Reading aloud' : speech === 'paused' ? 'Reading paused' : ''}
        </p>
        {notice && (
          <p className="reading-bar__notice" role="status">
            <Icon name="info" size={16} /> {notice}
          </p>
        )}
      </div>

      {/* Reading settings */}
      <Modal open={settingsOpen} onClose={() => setSettingsOpen(false)} label="Reading settings" className="settings-modal">
        <div className="settings-sheet">
          <div className="settings-sheet__head">
            <div>
              <p className="eyebrow">Make yourself comfortable</p>
              <h2 className="settings-sheet__title">Reading settings</h2>
            </div>
            <button type="button" className="icon-btn" onClick={() => setSettingsOpen(false)} aria-label="Close reading settings" data-autofocus>
              <Icon name="close" size={24} />
            </button>
          </div>

          <div className="settings-group" role="group" aria-labelledby="setting-text">
            <h3 id="setting-text" className="settings-group__title">
              Text size
            </h3>
            <div className="settings-options settings-options--four">
              {TEXT_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={`settings-option ${settings.textScale === option.value ? 'is-active' : ''}`}
                  aria-pressed={settings.textScale === option.value}
                  onClick={() => setSetting('textScale', option.value)}
                >
                  <span className="settings-option__sample" style={{ fontSize: option.size }} aria-hidden="true">
                    {option.sample}
                  </span>
                  <span className="settings-option__label">{option.label}</span>
                </button>
              ))}
            </div>
            <p className="settings-group__hint">Text size changes across the whole site and is remembered on this device.</p>
          </div>

          <div className="settings-group" role="group" aria-labelledby="setting-mode">
            <h3 id="setting-mode" className="settings-group__title">
              Reading mode
            </h3>
            <div className="settings-options settings-options--two">
              {MODE_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={`settings-option settings-option--mode ${settings.readMode === option.value ? 'is-active' : ''}`}
                  aria-pressed={settings.readMode === option.value}
                  onClick={() => setSetting('readMode', option.value)}
                >
                  <span className={`settings-option__swatch settings-option__swatch--${option.value}`} aria-hidden="true">
                    <Icon name={option.icon} size={20} />
                  </span>
                  <span>
                    <span className="settings-option__label">{option.label}</span>
                    <span className="settings-option__hint">{option.hint}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="settings-group" role="group" aria-labelledby="setting-easy">
            <h3 id="setting-easy" className="settings-group__title">
              Easy-read summaries
            </h3>
            <div className="settings-options settings-options--two">
              <button
                type="button"
                className={`settings-option ${settings.easyRead ? 'is-active' : ''}`}
                aria-pressed={settings.easyRead}
                onClick={() => setSetting('easyRead', true)}
              >
                <span className="settings-option__label">On</span>
                <span className="settings-option__hint">Show a plain-language summary at the start of each chapter</span>
              </button>
              <button
                type="button"
                className={`settings-option ${!settings.easyRead ? 'is-active' : ''}`}
                aria-pressed={!settings.easyRead}
                onClick={() => setSetting('easyRead', false)}
              >
                <span className="settings-option__label">Off</span>
                <span className="settings-option__hint">Read the full chapter text only</span>
              </button>
            </div>
          </div>

          <button type="button" className="btn btn--primary settings-sheet__done" onClick={() => setSettingsOpen(false)}>
            Done
          </button>
        </div>
      </Modal>

      {/* Chapter list */}
      <Modal open={chaptersOpen} onClose={() => setChaptersOpen(false)} label="Chapters" className="chapters-modal">
        <div className="chapters-sheet">
          <div className="settings-sheet__head">
            <div>
              <p className="eyebrow">Jump to</p>
              <h2 className="settings-sheet__title">Chapters</h2>
            </div>
            <button type="button" className="icon-btn" onClick={() => setChaptersOpen(false)} aria-label="Close chapter list" data-autofocus>
              <Icon name="close" size={24} />
            </button>
          </div>
          <ol className="chapters-sheet__list">
            {(chapters ?? []).map((chapter) => (
              <li key={chapter.id}>
                <button type="button" className="chapters-sheet__item" onClick={() => goToChapter(chapter.id)}>
                  <span className="chapters-sheet__num">{chapter.number}</span>
                  <span className="chapters-sheet__title">{chapter.title}</span>
                  <Icon name="arrowRight" size={18} />
                </button>
              </li>
            ))}
          </ol>
        </div>
      </Modal>
    </>
  );
}
