import { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, MotionConfig, useReducedMotion } from 'framer-motion';
import { PrefsProvider } from './lib/settings';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { HomePage } from './pages/HomePage';
import { ExplorePage } from './pages/ExplorePage';
import { BrandPage } from './pages/BrandPage';
import { FoundersPage } from './pages/FoundersPage';
import { FounderPage } from './pages/FounderPage';
import { StoriesPage } from './pages/StoriesPage';
import { StoryPage } from './pages/StoryPage';
import { TimelinePage } from './pages/TimelinePage';
import { ObjectsPage } from './pages/ObjectsPage';
import { ArchivePage } from './pages/ArchivePage';
import { ResearcherPage } from './pages/ResearcherPage';
import { DiscoverPage } from './pages/DiscoverPage';
import { BookmarksPage } from './pages/BookmarksPage';
import { AboutPage } from './pages/AboutPage';
import { NotFoundPage } from './pages/NotFoundPage';

/**
 * Scrolls to the top on a new page, or to the element named in the URL hash.
 * New pages enter after the previous page has faded out, so hash targets are
 * retried until the element exists.
 */
function ScrollManager() {
  const { pathname, hash, key } = useLocation();
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      return;
    }
    let cancelled = false;
    let tries = 0;
    const targetId = decodeURIComponent(hash.slice(1));
    const tryScroll = () => {
      if (cancelled) return;
      const el = document.getElementById(targetId);
      if (el) {
        el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
        return;
      }
      if (tries++ < 35) window.setTimeout(tryScroll, 100);
    };
    const timer = window.setTimeout(tryScroll, 380);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [pathname, hash, key, reduce]);

  return null;
}

function AppShell() {
  const location = useLocation();
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to main content
      </a>
      <ScrollManager />
      <Header />
      <AnimatePresence mode="wait" initial={false}>
        <Routes location={location} key={location.pathname}>
          <Route path="/" element={<HomePage />} />
          <Route path="/explore" element={<ExplorePage />} />
          <Route path="/brand/:slug" element={<BrandPage />} />
          <Route path="/founders" element={<FoundersPage />} />
          <Route path="/founder/:slug" element={<FounderPage />} />
          <Route path="/stories" element={<StoriesPage />} />
          <Route path="/stories/:slug" element={<StoryPage />} />
          <Route path="/timeline" element={<TimelinePage />} />
          <Route path="/objects" element={<ObjectsPage />} />
          <Route path="/archive" element={<ArchivePage />} />
          <Route path="/researcher" element={<ResearcherPage />} />
          <Route path="/discover" element={<DiscoverPage />} />
          <Route path="/saved" element={<BookmarksPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </AnimatePresence>
      <Footer />
    </>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <PrefsProvider>
          <AppShell />
        </PrefsProvider>
      </BrowserRouter>
    </MotionConfig>
  );
}
