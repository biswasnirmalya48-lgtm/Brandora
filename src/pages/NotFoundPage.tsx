import { Link } from 'react-router-dom';
import { Page } from '../components/Page';
import { AnimatedHeading } from '../components/Reveal';
import { Icon } from '../components/Icon';

export function NotFoundPage() {
  return (
    <Page className="notfound-page">
      <section className="section section--paper notfound" aria-label="Page not found">
        <div className="container container--narrow notfound__inner">
          <p className="eyebrow">Page not found</p>
          <AnimatedHeading as="h1" text="This shelf is empty" className="notfound__title" />
          <p className="notfound__text">
            The page you were looking for is not in the archive. It may have moved, or the address may be mistyped. Try the search,
            or start again from the collection.
          </p>
          <div className="notfound__actions">
            <Link to="/" className="btn btn--primary">
              Return home <Icon name="arrowRight" size={18} />
            </Link>
            <Link to="/explore" className="btn btn--ghost">
              Explore the brands
            </Link>
          </div>
        </div>
      </section>
    </Page>
  );
}
