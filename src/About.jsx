import { layoutSwitchThreshold } from './useMosaicPan';
import PillSwitch from './PillSwitch';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Bio, { RevealWords } from './Bio';
import { reducedMotion } from './settings';

const sections = ['Bio', 'Work experience', 'Clients', 'Activities', 'Beyond', 'Contact'];
const experience = [
  ['Freelance Designer', '', 'Present'],
  ['Incoming Design Intern', 'Rilla', '2027'],
  ['Design Intern', 'IBM', '2026'],
  ['Design Intern', 'frog', '2025'],
  ['Design Intern', 'Replit', '2022 - 2024'],
];
const clients = [
  'Google', 'Microsoft', 'frog', 'Rilla', 'General Counsel AI', 'Replit',
  'Monarcha', 'Deadline', 'ROZE Clinics', 'Hyperform', 'OSS Capital',
];
const activities = [
  ['Design Consulting at Cornell', '', 'Project Manager, Instructor, Vice President', 'https://designconsultingcornell.com/'],
  ['Cornell Digital Tech & Innovation', '', 'Full Team Lead', 'https://cornelldti.org/'],
  ['Cornell UX Design', '', 'Newsletter Lead', 'https://cudesign.beehiiv.com/'],
  ['WVBR 93.5 FM', '', 'Web Director', 'https://cornellmediaguild.org/'],
];
const beyond = {
  'How did I get here?': "My journey started in 7th grade, when we were learning Python as part of a CS class. I always found it fascinating how typing a few commands would lead to outputs on the black terminal screen. The following year, we did a module on HTML/CSS/JS and that felt like an even bigger leap! Instead of just white text on the black terminal screen, you could create shapes, colors, images, and more! I enjoyed it so much that I started exploring web design more deeply, which eventually led me to discover the world of UI/UX design.\n\nSince then, design has been my main focus, but I've always kept the technical side close. Being able to actually build what I design feels like a superpower that closes the gap between an idea and a finished product.\n\nThat mindset led me to my first professional experience: interning at Replit at 15 years old. I spent three years there, working during the summers and part-time throughout high school, and those years shaped me immensely. They deepened my technical knowledge and I consider many of my design opinions to have been formed at Replit.\n\nI still remember the first time I shipped code to production. It was a one-line change: adding an icon to a button component. Tiny in scope, but incredibly meaningful to me. Seeing something I had contributed become part of a real product—and being able to point to that specific change—was just so rewarding!",
  "Design is broad. What's my corner of it?": "I've always been drawn to the visual and systemic side of things. I love making interfaces that feel polished and intentional, but I also enjoy the underlying structure that makes them consistent and scalable.\n\nI'm most at home with things like high-fidelity mockups, design systems, and accessibility. Getting the details right (eg: color tokens, type scales, spacing systems, interaction states) is genuinely satisfying to me because those small decisions compound. Most users won't consciously notice them, but together they're what make an interface feel intuitive and polished.\n\nRecently, I've also gained an interest in the orchestration side: pulling together user and business needs, design constraints, engineering resources, and edge cases into something coherent.",
  'Hot takes': [
    'The Poppins font is an abomination',
    'Helvetica is king',
    'Designers should code and ship to production (at least once)',
    'Keyboard shortcuts are the ultimate productivity hack',
    'Every app needs a "Remind me in X hours" button (like the Slack feature)',
    'School should teach how to type fast',
    'A 2 hour lunch break is sacred',
    'Your personal site is your hardest client',
    "High agency is the most underrated work attribute; do what you say you'll do, and do it well",
    'Honest feedback is a gift, but most people are too scared to give it',
    'Less border radius is better',
    'Naming things in a design system is 40% of the work',
    'People should respond to messages faster',
    'You should switch browsers every couple of months because variety is the spice of life',
    'Most importantly: never trust a bulleted list of hot takes!',
  ],
  Sports: "I've made it a goal to try out at least 1 new sport every semester at Cornell! So far: ping pong, fencing, bowling, rock-climbing, wilderness first aid training, tennis, sailing. Let me know what I should try next!\n\nI also enjoy going to the gym regularly: it’s the best reset after a full day of staring at screens.",
  Shows: "I've started watching a lot more television lately, both series and films, and I've found myself drawn to a very specific kind of storytelling.\n\nMy favorite genre sits somewhere between psychological thriller and surreal horror. Think Severance, Backrooms, Pluribus, and Silo. The more unsettling, the better!",
  Community: "Giving back matters a lot to me. I've found real joy in teaching — whether that's TAing an [intro web design course at Bowers](https://classes.cornell.edu/browse/roster/FA26/class/INFO/1300) or mentoring students through my [design club](https://designconsultingcornell.com/).\n\nMy goal as a teacher is to pass on the same curiosity that got me into this field in the first place. I wouldn't be here without the people who took the time to show me things, and that still shapes how I work today.",
};

function Entries({ title, entries }) {
  return <section id={title.toLowerCase().replace(' ', '-')}>
    <h2>{title}</h2>
    <dl>{entries.map(([role, company, detail, url]) => <div key={role + company}>
      <dt>{url
        // Entries with a site link out; the arrow only shows once the title is hovered or focused.
        ? <a className="entry-link" href={url} target="_blank" rel="noopener noreferrer">{role}
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 11.5l7-7M5.5 4.5h6v6" /></svg>
          <span className="visually-hidden"> (opens in a new tab)</span></a>
        : <>{role}{company && <><br />{company}</>}</>}</dt><dd>{detail}</dd>
    </div>)}</dl>
  </section>;
}

export default function About({ settled }) {
  const [active, setActive] = useState('bio');
  const reader = useRef(null);
  const scrollingTo = useRef(null);
  useLayoutEffect(() => {
    const page = reader.current.closest('.page');
    const motion = reducedMotion;
    // Already seen in this visit: everything is simply there, no scroll reveal.
    if (settled || motion.matches || !window.IntersectionObserver) return;
    const pieces = page.querySelectorAll(
      '.bio-paragraph > span, .reader h2, .reader dt, .reader dd, .client-list li, .reader summary, .beyond-copy :is(p, li) span, .contact-links a, footer a, footer span, footer .prefs-toggle'
    );
    const nextStart = new Map();
    const bio = page.querySelector('#bio');
    let rate = 1;
    let previousY = window.scrollY;
    let sampledAt = performance.now();
    let clockAt = sampledAt;
    let clock = 0;
    let frame = 0;

    // Schedule stagger and motion on the same clock, including reveals already queued.
    function revealTime(now) {
      return clock + (now - clockAt) * rate;
    }

    function applyRate() {
      for (const animation of page.getAnimations({ subtree: true })) {
        if (animation.animationName === 'text-focus-in') {
          animation.updatePlaybackRate(rate);
        }
      }
    }

    function sampleScroll(now) {
      const elapsed = Math.min(50, Math.max(1, now - sampledAt));
      const y = window.scrollY;
      const speed = Math.abs(y - previousY) / elapsed;
      const targetRate = 1 + 0.55 * Math.min(1, speed / 2.5);
      const smoothing = targetRate > rate ? 48 : 150;
      let nextRate = rate + (targetRate - rate) * (1 - Math.exp(-elapsed / smoothing));
      if (targetRate === 1 && nextRate < 1.015) nextRate = 1;
      clock = revealTime(now);
      clockAt = sampledAt = now;
      previousY = y;
      if (rate !== nextRate) {
        rate = nextRate;
        applyRate();
      }
      frame = rate > 1 ? requestAnimationFrame(sampleScroll) : 0;
    }

    function trackScroll() {
      if (!frame) frame = requestAnimationFrame(sampleScroll);
    }

    function reveal(entries, observer) {
      const now = revealTime(performance.now());
      const lineStarts = new Map();
      const orderedEntries = [...entries].sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      for (const { target, intersectionRatio, boundingClientRect } of orderedEntries) {
        if (intersectionRatio < 0.15) continue;
        const group = target.closest('.beyond-copy, section, aside, header, footer');
        const byLine = group.id === 'bio' || group.matches('.beyond-copy');
        // All words on the same visual line share an entrance.
        const line = boundingClientRect.top;
        let start = byLine ? lineStarts.get(line) : undefined;
        if (start === undefined) {
          // Let the last queued bio line finish before starting Work experience.
          const nextBioLine = nextStart.get(bio);
          const afterBio = group.id === 'work-experience' && nextBioLine !== undefined
            ? nextBioLine + 600
            : 0;
          start = Math.max(now, nextStart.get(group) ?? 0, afterBio);
          nextStart.set(group, start + (byLine ? 115 : 76));
          if (byLine) lineStarts.set(line, start);
        }
        const timingOwner = target.matches('summary') ? target.parentElement : target;
        timingOwner.style.setProperty('--reveal-delay', Math.round(start - now) + 'ms');
        target.dataset.reveal = 'enter';
        observer.unobserve(target);
      }
      if (rate > 1) applyRate();
    }
    const observer = new IntersectionObserver(reveal, { rootMargin: '0px 0px -36px', threshold: 0.15 });
    // Footer links can sit in the last few pixels of the scrollable page.
    const footerObserver = new IntersectionObserver(reveal, { threshold: 0.15 });
    for (const piece of pieces) {
      // Closed accordions animate on open instead of on scroll.
      if (piece.matches('details:not([open]) .beyond-copy span')) continue;
      piece.dataset.reveal = 'waiting';
      if (piece.closest('footer')) footerObserver.observe(piece);
      else observer.observe(piece);
    }
    // Accordions open and close by animating their real height, so the motion is the
    // same in every browser and can be reversed mid-way without a jump.
    const running = new WeakMap();
    function onAccordion(event) {
      const summary = event.target.closest('.reader summary');
      if (!summary) return;
      event.preventDefault();
      const details = summary.parentElement;
      const copy = details.querySelector('.beyond-copy');
      const opening = !details.open || details.hasAttribute('data-closing');
      const from = details.open ? copy.getBoundingClientRect().height : 0;
      running.get(details)?.forEach(animation => animation.cancel());
      details.open = true;
      // The icon follows this attribute, so it turns back as the close starts, not when it ends.
      details.toggleAttribute('data-closing', !opening);
      const full = copy.scrollHeight;
      const to = opening ? full : 0;
      const duration = (opening ? 480 : 380) * Math.max(.6, Math.abs(to - from) / (full || 1));
      const size = copy.animate({ height: [from + 'px', to + 'px'] },
        { duration, easing: 'cubic-bezier(.3,0,.15,1)', fill: 'forwards' });
      // Opacity and a short rise only: blurring long paragraphs while the height moves is what stuttered.
      const fades = opening
        ? [...copy.querySelectorAll('p, li')].map((item, index) => item.animate(
          [{ opacity: 0, translate: '0 8px' }, { opacity: 1, translate: '0 0' }],
          { duration: 520, delay: 70 + Math.min(index, 8) * 28, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' }
        ))
        : [copy.animate({ opacity: [1, 0] }, { duration: duration * .7, easing: 'ease-out', fill: 'forwards' })];
      const animations = [size, ...fades];
      running.set(details, animations);
      size.onfinish = () => {
        if (!opening) {
          details.open = false;
          details.removeAttribute('data-closing');
          for (const animation of animations) animation.cancel();
        } else size.cancel();
        running.delete(details);
      };
    }
    // A second or third quick click would select the title's word or line. A single press and a drag still select.
    function keepClicksFromSelecting(event) {
      if (event.detail > 1 && event.target.closest('.reader summary')) event.preventDefault();
    }
    function clear() {
      window.removeEventListener('scroll', trackScroll);
      cancelAnimationFrame(frame);
      observer.disconnect();
      footerObserver.disconnect();
      for (const piece of pieces) {
        delete piece.dataset.reveal;
        const timingOwner = piece.matches('summary') ? piece.parentElement : piece;
        timingOwner.style.removeProperty('--reveal-delay');
      }
    }
    window.addEventListener('scroll', trackScroll, { passive: true });
    page.addEventListener('click', onAccordion);
    page.addEventListener('mousedown', keepClicksFromSelecting);
    motion.addEventListener('change', clear);
    return () => {
      clear();
      page.removeEventListener('click', onAccordion);
      page.removeEventListener('mousedown', keepClicksFromSelecting);
      motion.removeEventListener('change', clear);
    };
  }, []);
  useEffect(() => {
    const pane = reader.current;
    const about = pane.parentElement;
    const footer = about.nextElementSibling;
    function update() {
      const start = parseFloat(getComputedStyle(pane.firstElementChild).scrollMarginTop) || 48;
      // The switch stays through Contact, where its own button lands, at every width. It leaves
      // only once the page is scrolled on into the footer and the footer's columns run under it.
      const pill = about.firstElementChild.getBoundingClientRect();
      const pastContact = pane.lastElementChild.getBoundingClientRect().top < start - 24;
      const onFooter = pastContact && footer.getBoundingClientRect().top < pill.bottom
        && [...footer.children].some(block => {
          const rect = block.getBoundingClientRect();
          return rect.right > pill.left - 8 && rect.left < pill.right + 8;
        });
      // It also bows out just before the very bottom of the page, where the footer sits low.
      const remaining = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
      about.toggleAttribute('data-scrolled', window.scrollY >= layoutSwitchThreshold && !onFooter && remaining > 96);
      const passed = [...pane.children].filter(section => section.getBoundingClientRect().top <= start + 2);
      const atEnd = pane.lastElementChild.getBoundingClientRect().top <= Math.max(start + 2, window.innerHeight * .25);
      const current = atEnd ? 'contact' : passed.at(-1)?.id || 'bio';
      if (scrollingTo.current !== null) {
        clearTimeout(scrollingTo.current);
        scrollingTo.current = setTimeout(() => {
          scrollingTo.current = null;
          setActive(current);
        }, 120);
      } else {
        setActive(current);
      }
    }
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
    return () => {
      clearTimeout(scrollingTo.current);
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);
  return <main className="about">
    <aside aria-label="Section index">
      <PillSwitch navigation label="About sections">{sections.map(title => {
      const id = title.toLowerCase().replace(' ', '-');
      return <button key={id} type="button" onClick={() => {
        // Keep the selector on the destination while passing intermediate sections.
        clearTimeout(scrollingTo.current);
        scrollingTo.current = setTimeout(() => { scrollingTo.current = null; }, 250);
        setActive(id);
        if (location.hash !== '#' + id) history.pushState(history.state, '', '#' + id);
        document.getElementById(id)?.scrollIntoView({ block: 'start' });
      }} aria-current={active === id ? 'location' : undefined}>{title}</button>;
    })}</PillSwitch>
    </aside>
    <article ref={reader} className="reader" aria-label="About Clément">
      <Bio />
      <Entries title="Work experience" entries={experience} />
      <section id="clients" aria-labelledby="clients-title">
        <h2 id="clients-title">Clients</h2>
        <ul className="client-list">
          {clients.map(client => <li key={client}>{client}</li>)}
        </ul>
      </section>
      <Entries title="Activities" entries={activities} />
      <section id="beyond"><h2>Beyond</h2>{Object.entries(beyond).map(([title, copy]) =>
        <details key={title}><summary>{title}</summary><div className="beyond-copy">{Array.isArray(copy)
          ? <ul>{copy.map(item => <li key={item}><RevealWords copy={item} /></li>)}</ul>
          : <p><RevealWords copy={copy} /></p>}</div></details>
      )}</section>
      <section id="contact"><h2>Contact</h2><div className="contact-links">
        <a href="mailto:cpr58@cornell.edu" target="_blank" rel="noopener noreferrer">Email</a>
        <a href="https://www.linkedin.com/in/clementroze" target="_blank" rel="noopener noreferrer">LinkedIn</a>
        <a href="https://x.com/TheBookie0" target="_blank" rel="noopener noreferrer">Twitter</a>
        <a href="https://dribbble.com/clementroze" target="_blank" rel="noopener noreferrer">Dribbble</a>
        <a href="/Clement-Roze-Resume.pdf" target="_blank" rel="noopener noreferrer">Résumé</a>
      </div></section>
    </article>
  </main>;
}
