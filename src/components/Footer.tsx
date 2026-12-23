import { Link } from 'react-router-dom';
import { useReducedMotion } from 'framer-motion';
import { Icon } from './Icon';
import { BrandoraMark } from './Brandmark';

const COLUMNS = [
  {
    title: 'Explore',
    links: [
      { to: '/explore', label: 'All brands' },
      { to: '/timeline', label: 'Timeline' },
      { to: '/founders', label: 'Founders' },
      { to: '/stories', label: 'Case studies' },
      { to: '/objects', label: 'Objects' },
    ],
  },
  {
    title: 'Discover',
    links: [
      { to: '/researcher', label: 'Ask the archive' },
      { to: '/discover', label: 'Daily discovery' },
      { to: '/archive', label: 'Image archive' },
      { to: '/saved', label: 'Saved' },
    ],
  },
  {
    title: 'About',
    links: [
      { to: '/about', label: 'About Brandora' },
      { to: '/about#sources', label: 'Sources & credits' },
      { to: '/about#accessibility', label: 'Accessibility' },
      { to: '/about#researcher', label: 'How Ask works' },
    ],
  },
];

export function Footer() {
  const reduce = useReducedMotion();

  return (
    <footer className="site-footer">
      <div className="container">
        <div className="site-footer__top">
          <div className="site-footer__brand">
            <Link to="/" className="brandmark brandmark--footer">
              <span className="brandmark__text">
                <span className="brandmark__name">
                  <BrandoraMark className="brandora-mark" />
                  randora
                </span>
              </span>
            </Link>
            <p className="site-footer__tagline">Every brand has a story. Every story has a lesson.</p>
            <p className="site-footer__note">
              An interactive museum of global business history, made for curious readers of every age.
            </p>
            <p className="site-footer__made">
              Made by Nirmalya with love <span className="site-footer__heart" aria-hidden="true">♥</span>
            </p>
          </div>

          <nav className="site-footer__cols" aria-label="Footer navigation">
            {COLUMNS.map((column) => (
              <div className="site-footer__col" key={column.title}>
                <h2 className="site-footer__title">{column.title}</h2>
                <ul>
                  {column.links.map((link) => (
                    <li key={link.to + link.label}>
                      <Link to={link.to}>{link.label}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className="site-footer__bottom">
          <p>© 2026 Brandora. An educational archive. Brand names belong to their owners.</p>
          <p className="site-footer__credits">
            Historical images come from Wikimedia Commons and are used under public domain or Creative Commons licences. Each
            image carries its caption, date, creator and licence in the text.
          </p>
          <button
            type="button"
            className="site-footer__top-btn"
            onClick={() => window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })}
          >
            Back to top <Icon name="arrowUp" size={16} />
          </button>
        </div>
      </div>
    </footer>
  );
}
