import { Link } from 'react-router-dom';
import { usePrefs } from '../lib/settings';
import { imgSrc, imgSrcSet } from '../data/images';
import { Page } from '../components/Page';
import { AnimatedHeading, Reveal } from '../components/Reveal';
import { Icon } from '../components/Icon';
import { NextLink } from '../components/NextLink';

const KIND_LABELS = {
  brand: 'Brand journey',
  story: 'Case study',
  founder: 'Founder profile',
} as const;

export function BookmarksPage() {
  const { bookmarks, removeBookmark, cloudStatus } = usePrefs();

  return (
    <Page className="saved-page">
      <header className="page-hero">
        <div className="container page-hero__inner">
          <p className="eyebrow">Your saved reading</p>
          <AnimatedHeading as="h1" text="Bookmarks" className="page-hero__title" />
          <p className="page-hero__lede">
            Stories you have saved for later. Bookmarks are kept in this browser and need no account. When the database is on,
            they also sync to your saved reading list for this device.
          </p>
        </div>
      </header>

      <section className="section section--paper" aria-label="Saved items">
        <div className="container container--narrow">
          {bookmarks.length === 0 ? (
            <div className="empty-state">
              <span className="empty-state__icon" aria-hidden="true">
                <Icon name="bookmark" size={30} />
              </span>
              <h2>Nothing saved yet</h2>
              <p>
                Open any brand journey, case study or founder profile and press <strong>Save</strong>, in the reading bar or at the
                top of the page. It will wait for you here.
              </p>
              <div className="empty-state__actions">
                <Link to="/explore" className="btn btn--primary">
                  Explore the brands <Icon name="arrowRight" size={18} />
                </Link>
                <Link to="/stories" className="btn btn--ghost">
                  Read a case study
                </Link>
              </div>
            </div>
          ) : (
            <>
              <p className="saved-count" role="status">
                {bookmarks.length} saved {bookmarks.length === 1 ? 'item' : 'items'}
              </p>
              <p className={`saved-sync ${cloudStatus === 'synced' ? 'saved-sync--synced' : ''}`} role="status">
                {cloudStatus === 'synced'
                  ? 'Synced with your saved reading list.'
                  : cloudStatus === 'checking'
                    ? 'Checking sync…'
                    : 'Saved on this device only.'}
              </p>
              <ul className="saved-list">
                {bookmarks.map((item, index) => (
                  <Reveal key={item.id} delay={index * 0.04}>
                    <li className="saved-item">
                      <Link to={item.path} className="saved-item__main">
                        {item.image ? (
                          <img className="saved-item__image" src={imgSrc(item.image, 480)} srcSet={imgSrcSet(item.image)} sizes="118px" alt="" loading="lazy" decoding="async" />
                        ) : (
                          <span className="saved-item__placeholder" aria-hidden="true">
                            <Icon name="book" size={24} />
                          </span>
                        )}
                        <span className="saved-item__body">
                          <span className="eyebrow">
                            {KIND_LABELS[item.kind]} · saved{' '}
                            {new Date(item.savedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                          </span>
                          <span className="saved-item__title">{item.title}</span>
                          {item.subtitle && <span className="saved-item__sub">{item.subtitle}</span>}
                          <span className="text-link">
                            Continue reading <Icon name="arrowRight" size={16} />
                          </span>
                        </span>
                      </Link>
                      <button
                        type="button"
                        className="saved-item__remove"
                        onClick={() => removeBookmark(item.id)}
                        aria-label={`Remove “${item.title}” from saved reading`}
                      >
                        <Icon name="trash" size={19} />
                      </button>
                    </li>
                  </Reveal>
                ))}
              </ul>
            </>
          )}
        </div>
      </section>
      <NextLink to="/explore" label="Explore the brands" />
    </Page>
  );
}
