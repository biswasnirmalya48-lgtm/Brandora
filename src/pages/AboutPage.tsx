import { Link } from 'react-router-dom';
import { ARCHIVE_STATS } from '../data';
import { Page } from '../components/Page';
import { AnimatedHeading, Reveal } from '../components/Reveal';
import { Icon } from '../components/Icon';
import { NextLink } from '../components/NextLink';

const STEPS = [
  {
    number: '01',
    title: 'Find a brand',
    text: 'Use the search bar or open Explore to choose a company. You can filter by industry, country or outcome.',
  },
  {
    number: '02',
    title: 'Read the journey',
    text: 'Each profile opens like a short history book: a brief introduction, then chapters, then a timeline you can click and filter.',
  },
  {
    number: '03',
    title: 'Make yourself comfortable',
    text: 'In any reading page, use Reading settings (Aa) to change the text size, switch to dark mode or turn on easy-read summaries. Use Read aloud to listen.',
  },
  {
    number: '04',
    title: 'Keep what matters',
    text: 'Press Save to keep a story in Bookmarks. Numbered squares mark evidence: verified records, interpretation and labelled hypotheses.',
  },
];

const ACCESS_FEATURES = [
  'Large body text (about 18px on desktop) with comfortable line spacing, and a text-size control that changes the whole site.',
  'Clear keyboard focus outlines on every link, button and form field. Use Tab to move, Enter to open, and Escape to close dialogs and menus.',
  'A “Skip to main content” link at the top of every page for keyboard and screen-reader users.',
  'Read-aloud with pause, resume and stop on every reading page (in browsers that support speech synthesis).',
  'Reduced-motion support: animations are removed or shortened when your device asks for less motion.',
  'Dark reading mode for low-light reading, and easy-read one-sentence summaries for each chapter.',
  'Dialogs that keep focus inside, close with Escape and return focus to the button that opened them.',
  'Descriptive alternative text for historical images, and visible captions, dates and credits for every archive image.',
];

export function AboutPage() {
  return (
    <Page className="about-page">
      <header className="page-hero">
        <div className="container page-hero__inner">
          <p className="eyebrow">About the museum</p>
          <AnimatedHeading as="h1" text="About Brandora" className="page-hero__title" />
          <p className="page-hero__lede">
            Brandora is an interactive digital museum where the history of the world’s brands comes alive. It is free to read, needs
            no account, and is made for curious people of every age.
          </p>
        </div>
      </header>

      <section className="section section--paper about" aria-label="About Brandora">
        <div className="container container--narrow">
          <Reveal className="about-section">
            <p className="eyebrow">What this museum is</p>
            <p className="profile-intro__lead dropcap">
              Brandora is an educational archive of {ARCHIVE_STATS.brands} brand journeys, {ARCHIVE_STATS.founders} founder profiles,{' '}
              {ARCHIVE_STATS.stories} case studies, {ARCHIVE_STATS.events} timeline moments and {ARCHIVE_STATS.images} historical
              images. It covers companies from 1865 to the present day, in the United States, Japan and Finland.
            </p>
            <p>
              The design borrows from the places where history is kept: a museum gallery, an old library and a carefully printed
              magazine. The aim is not to look old-fashioned. It is to make history feel calm, clear and worth exploring — and to
              keep the interface simple enough for a child, a grandparent or a first-time visitor to use without instructions.
            </p>
          </Reveal>

          <Reveal className="about-section">
            <h2 className="about-h2">How to use the museum</h2>
            <ol className="about-steps">
              {STEPS.map((step) => (
                <li key={step.number} className="about-step">
                  <span className="about-step__num" aria-hidden="true">
                    {step.number}
                  </span>
                  <div>
                    <h3>{step.title}</h3>
                    <p>{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Reveal>

          <Reveal className="about-section" >
            <h2 className="about-h2" id="researcher">
              How Ask works
            </h2>
            <p>
              Ask the archive is the research desk built into the site. It is not a general chatbot and it does not search
              the live internet. It reads the same archive you can read here — brand histories, founder profiles, case studies,
              timelines and sources — and it answers questions about that material.
            </p>
            <p>
              Every answer separates three kinds of statement. <strong>Verified in the archive</strong> means a fact, date or record
              that appears in the archive and carries a source link. <strong>Interpretation</strong> is a reading of the evidence:
              reasonable people may disagree. <strong>Hypothesis</strong> is an imagined alternative for “what if” questions; it is
              labelled clearly and cannot be proved. You can switch between <strong>Simple</strong> and <strong>Advanced</strong>{' '}
              explanations at any time.
            </p>
            <p>
              The Researcher is a fixed, rule-based guide. It can miss the point of an unusual question, so check the sources linked
              under every answer. <Link to="/researcher" className="text-link">Open the research desk <Icon name="arrowRight" size={16} /></Link>
            </p>
          </Reveal>

          <Reveal className="about-section" >
            <h2 className="about-h2" id="accessibility">
              Accessibility
            </h2>
            <p>Brandora is built so that as many people as possible can use it. The site includes:</p>
            <ul className="about-list">
              {ACCESS_FEATURES.map((item) => (
                <li key={item}>
                  <Icon name="check" size={18} /> <span>{item}</span>
                </li>
              ))}
            </ul>
            <p>
              If something is hard to use, the reading controls are the best place to start: <strong>Reading settings</strong> (Aa)
              changes text size, reading mode and easy-read summaries on every reading page.
            </p>
          </Reveal>

          <Reveal className="about-section" >
            <h2 className="about-h2" id="sources">
              Sources & credits
            </h2>
            <p>
              Historical images are authentic photographs, portraits, objects, advertisements and documents from{' '}
              <a href="https://commons.wikimedia.org/" target="_blank" rel="noreferrer noopener">
                Wikimedia Commons
              </a>
              , used under public domain or Creative Commons licences. Each image carries its caption, date, creator, licence and a
              link to its source page — in its caption, in the lightbox, and on the{' '}
              <Link to="/archive">image archive</Link> page. Brandora does not use AI-generated images, and it never presents an
              invented picture as historical evidence.
            </p>
            <p>
              Written sources are linked under each brand journey, in every timeline moment and under each case study and founder
              profile. They include Wikipedia, Encyclopaedia Britannica, and company or museum history pages. A few chronology notes:
            </p>
            <ul className="about-list">
              <li>
                <Icon name="check" size={18} />{' '}
                <span>Dates and figures are simplified for general readers. Where sources differ, the archive uses the most widely reported figure and says “about”.</span>
              </li>
              <li>
                <Icon name="check" size={18} />{' '}
                <span>Some archive pictures show a later production version, a replica or a museum example. The caption says so where known.</span>
              </li>
              <li>
                <Icon name="check" size={18} />{' '}
                <span>Brand names, logos and trademarks belong to their owners. Brandora is an independent educational project and is not endorsed by any company in the archive.</span>
              </li>
              <li>
                <Icon name="check" size={18} />{' '}
                <span>Case studies, lessons and “what if” scenarios are interpretations, clearly separated from verified records.</span>
              </li>
            </ul>
            <p>
              <Link to="/archive" className="btn btn--ghost">
                Open the image archive <Icon name="arrowRight" size={18} />
              </Link>
            </p>
            <p className="about-made">
              Made by Nirmalya with love <span aria-hidden="true">♥</span>
            </p>
          </Reveal>
        </div>
      </section>
      <NextLink to="/explore" label="Start with a brand" />
    </Page>
  );
}
