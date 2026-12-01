// InsightFables: research-backed understanding of people, where the research is ahead of common
// belief. Built on FablesCore, which does the page shell, daily pick, weekly ramp, Unlimited,
// sharing, streaks, Stats and Help. This file supplies the settings, how a question is drawn, how
// an answer is checked, "What research shows" with its sources, and the awareness note.
//
// index.html plays puzzles/bank.js (reviewed questions only). preview.html plays
// puzzles/preview.js (drafts included) under its own saved data. Drafts are marked on screen.
(function () {
  'use strict';
  const PREVIEW = window.INSIGHTFABLES_PREVIEW ?? null;
  const bank = PREVIEW ?? window.INSIGHTFABLES_BANK;
  const TYPES = bank.types ?? {};
  const TOPICS = bank.topics ?? {};
  const STYLES = bank.styles ?? {};
  const AWARENESS = 'InsightFables is for awareness. It is not medical advice or a diagnosis. For questions about a condition, talk with a health care professional.';

  function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
      else node.setAttribute(k, v === true ? '' : v);
    }
    node.append(...children.flat().filter((c) => c != null && c !== false));
    return node;
  }

  const meta = (q) => el('p', { class: 'if-meta' },
    el('span', { class: 'if-topic' }, TOPICS[q.topic]?.badge ?? q.topic),
    el('span', {}, [TYPES[q.type]?.name, q.label, STYLES[q.style]?.name].filter(Boolean).join(' · ')),
    q.review === 'draft' ? el('span', { class: 'if-draft' }, 'Draft, not yet reviewed') : null);

  Fables.start({
    game: {
      id: PREVIEW ? 'insightfables-preview' : 'insightfables',
      name: 'InsightFables',
      tagline: 'What the research shows about people, beyond what we assume',
      icon: 'icons/icon.svg',
      color: '#86198f',
      colorDark: '#f0abfc',
      year: 2026,
      maxAttempts: 2,
      url: 'https://collegeville.github.io/InsightFables/',
      feedbackUrl: 'https://github.com/Collegeville/InsightFables/issues/new?title=Puzzle%20{id}%20({serial})',
      version: bank.version, // stamped by the publish; none when opened from disk
      conceptLabels: Object.fromEntries(Object.entries(TOPICS).map(([id, t]) => [id, t.name])),
      levelLabels: Object.fromEntries(Object.values(STYLES).map((s) => [s.level, s.name])),
      help: `
        <h2>How to play</h2>
        <p>Each day is about one topic, shown on a small badge (for example ADHD). It brings
        three <strong>Understand</strong> questions about everyday moments, then one
        <strong>Appreciate</strong> question about noticing a person's strengths.</p>
        <p>A <strong>scene</strong> describes a moment at work, with a friend, or at home: pick the
        most helpful and understanding response. An <strong>assumption check</strong> states a
        common belief: pick the statement that matches what the research shows. You get two tries
        when there are four choices, one when there are three.</p>
        <p>After each question, <strong>What research shows</strong> explains what might be going
        on, in plain words, with its source. The other choices are understandable first
        reactions, not wrong people.</p>
        <p>${AWARENESS}</p>
        ${PREVIEW ? '<p><strong>This is the preview.</strong> It plays every question, drafts included, and keeps its results apart from the real game.</p>' : ''}`,
      about: `
        <h2>Why these puzzles</h2>
        <p>Research on how people experience the world is often ahead of what most of us
        believe. InsightFables builds understanding a few questions a day, starting with
        <strong>In Their Shoes</strong>: understanding another person's experience. The first
        topics are ADHD and dyslexia (part of the family called specific learning disorders, or
        learning differences).</p>
        <h2>What you'll learn</h2>
        <ol>
          <li><strong>Understand:</strong> what a behavior might mean, and responses that help.</li>
          <li><strong>Appreciate:</strong> noticing a person's strengths, without stereotypes and without less support.</li>
        </ol>
        <p>Every answer traces to a named published source. Scenes are invented, with generic
        characters. It is for understanding and fun, never for grading.</p>
        <p>${AWARENESS}</p>`,
    },

    bank,

    render(q, area, play) {
      const choices = el('ol', { class: 'if-choices', 'aria-label': 'Choices' }, q.choices.map((text, i) => {
        const reveal = play.done && i === q.answer;
        const tried = play.answers.includes(i) && !reveal;
        return el('li', {}, el('button', {
          type: 'button',
          class: `if-choice${tried ? ' tried' : ''}${reveal ? ' is-answer' : ''}`,
          disabled: play.done || play.answers.includes(i),
          'aria-label': `${'ABCD'[i]}: ${text}${tried ? ', already tried' : ''}${reveal ? ', the most helpful answer' : ''}`,
          onclick: () => play.submit(i),
        }, el('span', { class: 'if-letter', 'aria-hidden': 'true' }, 'ABCD'[i]), el('span', {}, text)));
      }));
      area.append(
        meta(q),
        el('div', { class: `if-card if-${q.style}` }, el('p', { class: 'if-lead' }, q.lead), el('p', { class: 'if-prompt' }, q.prompt)),
        el('p', { class: 'if-ask' }, q.ask),
        choices,
      );
    },

    check(q, answer) {
      return answer === q.answer ? { correct: true, mark: 'hit' } : { correct: false, mark: 'miss' };
    },

    conceptOf: (q) => q.topic,

    // The topic badge is the only topic detail a shared result carries.
    shareNote: (q) => TOPICS[q.topic]?.badge ?? '',

    // "What research shows" after each question; the awareness note on the results screen.
    resultNote(q, { screen }) {
      if (screen === 'results') return [el('p', { class: 'if-awareness' }, AWARENESS)];
      if (!q.researchShows) return [];
      return [el('section', { class: 'if-shows', 'aria-label': 'What research shows' },
        el('h3', {}, 'What research shows'),
        el('p', {}, q.researchShows),
        q.note ? el('p', { class: 'if-note' }, q.note) : null,
        el('ul', { class: 'if-sources' }, q.sources.map((s) => el('li', {},
          el('span', {}, s.citation, ' '),
          el('a', { href: s.url, target: '_blank', rel: 'noopener' }, 'Read the source')))))];
    },
  });
})();
