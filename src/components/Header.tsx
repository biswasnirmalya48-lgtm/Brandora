import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { usePrefs } from '../lib/settings';
import { Icon } from './Icon';
import { Modal } from './Modal';
import { SearchOverlay } from './SearchBox';

const NAV = [
  { to: '/explore', label: 'Explore' },
  { to: '/timeline', label: 'Timeline' },
  { to: '/stories', label: 'Stories' },
  { to: '/researcher', label: 'Researcher' },
];

const MENU_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/explore', label: 'Explore all brands' },
  { to: '/timeline', label: 'Timeline of innovations' },
  { to: '/founders', label: 'Founders' },
  { to: '/stories', label: 'Case studies' },
  { to: '/objects', label: 'Objects that changed the world' },
  { to: '/archive', label: 'Image archive' },
  { to: '/researcher', label: 'Ask the Researcher' },
  { to: '/discover', label: 'Daily discovery' },
  { to: '/saved', label: 'Saved reading' },
  { to: '/about', label: 'About & sources' },
];

function isActivePath(pathname: string, to: string): boolean {
  if (to === '/explore') {
    return (
      pathname === '/explore' ||
      pathname.startsWith('/brand/') ||
      pathname.startsWith('/founder') ||
      pathname === '/objects' ||
      pathname === '/archive' ||
      pathname === '/discover'
    );
  }
  return pathname === to || pathname.startsWith(`${to}/`);
}

export function Header() {
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { bookmarks } = usePrefs();
  const location = useLocation();

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  return (
    <>
      <header className="site-header">
        <div className="container site-header__inner">
          <Link to="/" className="brandmark" aria-label="Brandora — home">
            <span className="brandmark__seal" aria-hidden="true">
              <Icon name="landmark" size={20} />
            </span>
            <span className="brandmark__text">
              <span className="brandmark__name">Brandora</span>
              <span className="brandmark__sub">A living museum of business history</span>
            </span>
          </Link>

          <nav className="site-nav" aria-label="Main navigation">
            {NAV.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`site-nav__link ${isActivePath(location.pathname, item.to) ? 'is-active' : ''}`}
                aria-current={isActivePath(location.pathname, item.to) ? 'page' : undefined}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="site-header__actions">
            <button type="button" className="header-btn" onClick={() => setSearchOpen(true)} aria-label="Search the archive">
              <Icon name="search" size={19} />
              <span>Search</span>
            </button>
            <Link
              to="/saved"
              className={`header-btn ${location.pathname === '/saved' ? 'is-active' : ''}`}
              aria-label={`Saved reading, ${bookmarks.length} saved`}
            >
              <Icon name="bookmark" size={19} />
              <span>Saved</span>
              {bookmarks.length > 0 && (
                <span className="header-btn__count" aria-hidden="true">
                  {bookmarks.length}
                </span>
              )}
            </Link>
            <button
              type="button"
              className="header-btn header-btn--menu"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
              aria-haspopup="dialog"
              aria-expanded={menuOpen}
            >
              <Icon name="menu" size={22} />
              <span>Menu</span>
            </button>
          </div>
        </div>
      </header>

      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />

      <Modal open={menuOpen} onClose={() => setMenuOpen(false)} label="Site menu" className="menu-modal">
        <div className="menu-sheet">
          <div className="menu-sheet__head">
            <p className="eyebrow">Menu</p>
            <button type="button" className="icon-btn" onClick={() => setMenuOpen(false)} aria-label="Close menu" data-autofocus>
              <Icon name="close" size={24} />
            </button>
          </div>
          <nav className="menu-sheet__nav" aria-label="All pages">
            {MENU_LINKS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`menu-link ${isActivePath(location.pathname, item.to) && (item.to !== '/' || location.pathname === '/') ? 'is-active' : ''}`}
              >
                <span>{item.label}</span>
                {item.to === '/saved' && bookmarks.length > 0 && <span className="menu-link__count">{bookmarks.length}</span>}
                <Icon name="arrowRight" size={20} />
              </Link>
            ))}
          </nav>
        </div>
      </Modal>
    </>
  );
}
