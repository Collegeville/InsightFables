#!/usr/bin/env node
// Builds the InsightFables puzzle banks from content/: node tools/build-bank.js
//
//   puzzles/bank.js     reviewed questions only. This is the game that is published.
//   puzzles/preview.js  every question, drafts included, for review on this Mac (preview.html).
//                       It is never published.
//
// An In Their Shoes day is one topic: its type's parts in order (3 Understand questions, then 1
// Appreciate), as types.yml says. Days rotate through the topics. A type without parts would make
// days of three or four questions. Every question is also an Unlimited puzzle on its own.
// Content problems (see tools/content.js) stop the build.
//
// Dates: the published bank starts on LAUNCH_DAY, which stays null until there are enough
// reviewed questions to launch (see the README). A day whose date has come is never changed: it
// is the record of what was played. Later days are laid out again from the current questions.
'use strict';
const { existsSync, readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const Fables = require('../fables-core/fables.js');
const { loadContent, ROOT } = require('./content.js');

const LAUNCH_DAY = null; // 'YYYY-MM-DD', a Monday, once reviewed scenes are ready and Mike decides to launch
const PREVIEW_DAY = '2026-11-30'; // the preview's first day; afterwards the core replays the set
const TIME_ZONE = 'America/Chicago';
const SEED = 'insightfables';

// A small seeded shuffle, so choice order is fixed for each question but not always "best first".
function shuffled(items, seedText) {
  // The same seeded generator as TestFables and the other games.
  let h = 1779033703 ^ seedText.length;
  for (let i = 0; i < seedText.length; i++) {
    h = Math.imul(h ^ seedText.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// A source written out as the line players see.
const citation = (s) => `${s.organization}. ${s.title}. ${s.year}.`;

// One question as the game shows it, with its sources written out.
function toPuzzle(q, content) {
  const style = content.styles.find((s) => s.id === q.style);
  const part = content.parts.find((p) => p.id === q.part);
  const order = shuffled(q.choices.map((_, i) => i), `${SEED}:${q.id}`);
  return {
    qid: q.id,
    kind: 'choice',
    type: q.type,
    topic: q.topic,
    ...(part && { part: part.id, label: part.name }),
    style: q.style,
    lead: style.lead,
    prompt: q.prompt,
    ask: q.ask ?? style.ask,
    choices: order.map((i) => q.choices[i].text),
    answer: order.findIndex((i) => q.choices[i].best),
    maxAttempts: q.choices.length >= 4 ? 2 : 1,
    researchShows: q.research_shows,
    ...(q.note && { note: q.note }),
    sources: q.sources.map((id) => ({ id, citation: citation(content.sourceById.get(id)), url: content.sourceById.get(id).url })),
    moral: q.moral,
    review: q.review,
  };
}

// The days that can be made from these questions: for a type with parts, each day is one topic's
// questions in part order (for In Their Shoes, 3 Understand and 1 Appreciate); topics take turns.
// Questions that do not fill a day wait for the next build.
function planDays(questions, content) {
  const perTopic = [];
  for (const type of content.types) {
    for (const topic of content.topics) {
      const mine = questions.filter((q) => q.type === type.id && q.topic === topic.id).sort((a, b) => a.id.localeCompare(b.id));
      if (!type.parts) { perTopic.push(intoDays(mine)); continue; }
      const pools = type.parts.map((p) => mine.filter((q) => q.part === p.id));
      const n = Math.min(...type.parts.map((p, i) => Math.floor(pools[i].length / p.count)));
      perTopic.push(Array.from({ length: n }, (_, d) => type.parts.flatMap((p, i) => pools[i].slice(d * p.count, (d + 1) * p.count))));
    }
  }
  const out = [];
  for (let k = 0; perTopic.some((days) => k < days.length); k++) for (const days of perTopic) if (k < days.length) out.push(days[k]);
  return out;
}

// Group questions into days of three or four: as many days as possible, the first ones taking
// four. Questions that do not fill a day wait for the next build.
function intoDays(list) {
  const days = Math.floor(list.length / 3);
  const fours = Math.min(days, list.length - 3 * days);
  const out = [];
  let k = 0;
  for (let d = 0; d < days; d++) {
    const size = d < fours ? 4 : 3;
    out.push(list.slice(k, k + size));
    k += size;
  }
  return out;
}

// The weekday ramp the core expects: Monday 1 to Saturday 6, Sunday a capstone.
const weekday = (date) => ((new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7) + 1;

function buildBank(questions, content, { firstDay, today, committed, name }) {
  const daily = [];
  const unlimited = [];
  if (firstDay) {
    // Days already played stay exactly as they were.
    const kept = (committed?.daily ?? []).filter((d) => Fables.dayNumber(d.date) <= Fables.dayNumber(today) && Fables.dayNumber(d.date) >= Fables.dayNumber(firstDay));
    const used = new Set(kept.flatMap((d) => d.parts.map((p) => p.qid)));
    daily.push(...kept.map(({ puzzleVersion, ...d }) => ({ ...d, parts: d.parts.map(({ puzzleVersion: _, ...p }) => p) })));
    let date = kept.length ? Fables.addDays(kept.at(-1).date, 1) : firstDay;
    for (const group of planDays(questions.filter((q) => !used.has(q.id)), content)) {
      const serial = daily.length + 1;
      const id = `if-d-${String(serial).padStart(4, '0')}`;
      const level = weekday(date);
      daily.push({
        id, serial, date, difficulty: level, capstone: level === 7, level: level === 7 ? 'capstone' : level,
        topic: group[0].topic,
        parts: group.map((q, k) => ({ id: `${id}${'abcdef'[k]}`, ...toPuzzle(q, content) })),
      });
      date = Fables.addDays(date, 1);
    }
  }
  // Unlimited: every question on its own, in the order questions were first added.
  const before = (committed?.unlimited ?? []).map((p) => p.qid);
  const order = [...before.filter((id) => questions.some((q) => q.id === id)), ...questions.map((q) => q.id).filter((id) => !before.includes(id)).sort()];
  order.forEach((qid, i) => {
    const q = questions.find((x) => x.id === qid);
    const style = content.styles.find((s) => s.id === q.style);
    unlimited.push({ id: `if-u-${qid}`, serial: i + 1, concept: q.topic, level: style.level, difficulty: style.level, ...toPuzzle(q, content) });
  });
  const bank = {
    game: 'InsightFables', seed: SEED, generator: 'build-bank.js v1', firstDay: daily[0]?.date ?? firstDay,
    types: Object.fromEntries(content.types.map((t) => [t.id, { name: t.name, badge: t.badge }])),
    topics: Object.fromEntries(content.topics.map((t) => [t.id, { name: t.name, badge: t.badge }])),
    styles: Object.fromEntries(content.styles.map((s) => [s.id, { name: s.name, level: s.level }])),
    daily, unlimited,
  };
  const versioned = Fables.versionPuzzles(bank, committed);
  const { ok, errors } = Fables.validateBank(versioned);
  if (!ok) throw new Error(`${name}: puzzle bank problems:\n- ${errors.join('\n- ')}`);
  return versioned;
}

function loadBank(file, variable) {
  if (!existsSync(file)) return null;
  const sandbox = {};
  new Function('window', readFileSync(file, 'utf8'))(sandbox);
  return sandbox[variable] ?? null;
}

const FILES = {
  bank: { file: join(ROOT, 'puzzles', 'bank.js'), variable: 'INSIGHTFABLES_BANK' },
  preview: { file: join(ROOT, 'puzzles', 'preview.js'), variable: 'INSIGHTFABLES_PREVIEW' },
};

function build({ today = Fables.today(new Date(), TIME_ZONE), launchDay = LAUNCH_DAY } = {}) {
  const content = loadContent();
  if (content.errors.length) throw new Error(`Content problems:\n- ${content.errors.join('\n- ')}`);
  const reviewed = content.questions.filter((q) => q.review === 'reviewed');
  return {
    content,
    bank: buildBank(reviewed, content, { firstDay: launchDay, today, committed: loadBank(FILES.bank.file, FILES.bank.variable), name: 'bank.js' }),
    preview: buildBank(content.questions, content, { firstDay: PREVIEW_DAY, today, committed: loadBank(FILES.preview.file, FILES.preview.variable), name: 'preview.js' }),
  };
}

function source(bank, variable, note) {
  return `// Generated by tools/build-bank.js from content/. Do not edit by hand.\n// ${note}\nwindow.${variable} = ${JSON.stringify(bank, null, 1)};\n`;
}

module.exports = { build, buildBank, intoDays, planDays, toPuzzle, loadBank, FILES, LAUNCH_DAY };

if (require.main === module) {
  try {
    const { content, bank, preview } = build();
    writeFileSync(FILES.bank.file, source(bank, FILES.bank.variable, 'Reviewed questions only: this is what is published.'));
    writeFileSync(FILES.preview.file, source(preview, FILES.preview.variable, 'Every question, drafts included, for preview.html. Never published.'));
    const drafts = content.questions.filter((q) => q.review === 'draft').length;
    const waiting = (b, n) => n - new Set(b.daily.flatMap((d) => d.parts.map((p) => p.qid))).size;
    console.log(`${content.questions.length} questions (${content.questions.length - drafts} reviewed, ${drafts} draft).`);
    console.log(`puzzles/bank.js: ${bank.daily.length} daily puzzles, ${bank.unlimited.length} Unlimited${LAUNCH_DAY ? '' : ' (no launch day set yet)'}.`);
    console.log(`puzzles/preview.js: ${preview.daily.length} daily puzzles from ${PREVIEW_DAY}, ${preview.unlimited.length} Unlimited; ${waiting(preview, content.questions.length)} questions wait to fill a day.`);
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}
