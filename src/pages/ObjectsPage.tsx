import { OBJECTS } from '../data';
import { Page } from '../components/Page';
import { AnimatedHeading, Reveal } from '../components/Reveal';
import { ObjectCard } from '../components/ObjectCard';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { NextLink } from '../components/NextLink';

export function ObjectsPage() {
  return (
    <Page className="objects-page">
      <header className="page-hero">
        <div className="container page-hero__inner">
          <p className="eyebrow">The object collection</p>
          <AnimatedHeading as="h1" text="Objects that changed the world" className="page-hero__title" />
          <p className="page-hero__lede">
            A car, a camera, a bottle, a phone, a game console. Museum labels for {OBJECTS.length} products that quietly rewrote
            daily life — and the companies that made them. Click any picture to enlarge it and read its credit.
          </p>
        </div>
      </header>

      <section className="section section--paper" aria-label="Museum objects">
        <div className="container">
          <div className="object-grid object-grid--page">
            {OBJECTS.map((object, index) => (
              <Reveal key={object.id} delay={(index % 3) * 0.05}>
                <ObjectCard object={object} number={index + 1} />
              </Reveal>
            ))}
          </div>

          <div className="collection-note">
            <p>
              <Icon name="info" size={18} /> Object photographs are authentic images of the products or their close descendants,
              drawn from Wikimedia Commons. Each label gives the object’s year and the brand story it belongs to. Some pictures show
              a later version or a museum example, not the exact first unit sold.
            </p>
            <Link to="/archive" className="btn btn--ghost">
              Browse the full image archive <Icon name="arrowRight" size={18} />
            </Link>
          </div>
        </div>
      </section>
      <NextLink to="/archive" label="Visit the image archive" />
    </Page>
  );
}
