'use strict';
// InsightFables checks: the content rules (sources, review, tone), the day plan, the two banks,
// and the published site (reviewed questions only).
const test = require('node:test');
const assert = require('node:assert/strict');
const { mkdtempSync, writeFileSync, readFileSync, cpSync, existsSync, rmSync } = require('node:fs');
const { join } = require('node:path');
const { tmpdir } = require('node:os');
const Fables = require('../fables-core/fables.js');
const { parseYaml } = require('../tools/yaml.js');
const { loadContent } = require('../tools/content.js');
const { build, buildBank, planDays, loadBank, FILES } = require('../tools/build-bank.js');

const ROOT = join(__dirname, '..');

test('the content reader reads lists of maps, quotes, folded text and flow lists', () => {
  assert.deepEqual(parseYaml('- id: a\n  tags: [x, "y, z"]\n  text: >\n    one\n    two\n  choices:\n    - text: "B # not a comment"\n      best: true'), [
    { id: 'a', tags: ['x', 'y, z'], text: 'one two', choices: [{ text: 'B # not a comment', best: true }] },
  ]);
  assert.throws(() => parseYaml('- id: a\n  id: b', 'x.yml'), /x\.yml:2/);
});

test('the committed content passes every check', () => {
  assert.deepEqual(loadContent().errors, []);
});

// A copy of the content with one extra question, to check that each rule catches its problem.
function withQuestion(change) {
  const root = mkdtempSync(join(tmpdir(), 'insightfables-'));
  cpSync(join(ROOT, 'content'), join(root, 'content'), { recursive: true });
  const q = change({
    id: 'extra-1', type: 'in-their-shoes', topic: 'adhd', part: 'understand', style: 'scene', prompt: 'A moment at work.',
    choices: [{ text: 'Ask what would help.', best: true }, { text: 'Assume the worst.' }, { text: 'Ignore it.' }],
    research_shows: 'Why.', sources: ['nimh-adhd'], review: 'draft', reviewed_by: '',
  });
  const lines = Object.entries(q).flatMap(([k, v]) => (k === 'choices'
    ? ['  choices:', ...v.flatMap((c) => [`    - text: ${JSON.stringify(c.text)}`, ...(c.best ? ['      best: true'] : [])])]
    : [`  ${k}: ${Array.isArray(v) ? `[${v.join(', ')}]` : JSON.stringify(v)}`]));
  writeFileSync(join(root, 'content', 'questions', 'extra.yml'), `- ${lines.join('\n').trimStart()}\n`);
  try { return loadContent(root).errors; } finally { rmSync(root, { recursive: true }); }
}
const fails = (change, pattern) => assert.ok(withQuestion(change).some((e) => pattern.test(e)), String(pattern));

test('no source, an unknown source, or no review field stops the build', () => {
  assert.deepEqual(withQuestion((q) => q), []);
  fails((q) => ({ ...q, sources: [] }), /no source/);
  fails((q) => ({ ...q, sources: ['blog-2020'] }), /unknown source "blog-2020"/);
  fails(({ review, ...q }) => q, /no review field/);
  fails((q) => ({ ...q, review: 'reviewed' }), /needs reviewed_by/);
  fails((q) => ({ ...q, review: 'reviewed', reviewed_by: 'MAH', sources: ['nice-ng87'] }), /not verified yet/);
});

test('the format rules: known topic and part, three or four choices, one best', () => {
  fails((q) => ({ ...q, topic: 'autism' }), /unknown topic/);
  fails((q) => ({ ...q, part: 'admire' }), /part must be one of understand, appreciate/);
  fails((q) => ({ ...q, choices: q.choices.slice(0, 2) }), /three or four choices/);
  fails((q) => ({ ...q, choices: q.choices.map((c) => ({ ...c, best: true })) }), /exactly one choice/);
});

test('the tone rules: no percentages, superpowers, famous people, medication, or diagnosis', () => {
  fails((q) => ({ ...q, research_shows: 'About 5% of adults.' }), /no percentages/);
  fails((q) => ({ ...q, choices: [{ text: 'It is their superpower.', best: true }, ...q.choices.slice(1)] }), /superpower/);
  fails((q) => ({ ...q, prompt: 'Many famous inventors had it.' }), /famous/);
  fails((q) => ({ ...q, research_shows: 'Medication helps.' }), /medication/);
  fails((q) => ({ ...q, prompt: 'Your colleague probably has ADHD.' }), /awareness, not diagnosis/);
  assert.deepEqual(withQuestion((q) => ({ ...q, research_shows: 'In a study of adults with ADHD and without.' })), []);
});

test('a day is one topic: three Understand questions, then one Appreciate; topics take turns', () => {
  const { content } = build();
  const q = (topic, part, n) => Array.from({ length: n }, (_, i) => ({ id: `${topic}-${part}-${i}`, type: 'in-their-shoes', topic, part }));
  const days = planDays([...q('adhd', 'understand', 7), ...q('adhd', 'appreciate', 2), ...q('dyslexia', 'understand', 3), ...q('dyslexia', 'appreciate', 1)], content);
  assert.deepEqual(days.map((d) => d.map((x) => `${x.topic}:${x.part}`).join(' ')), [
    'adhd:understand adhd:understand adhd:understand adhd:appreciate',
    'dyslexia:understand dyslexia:understand dyslexia:understand dyslexia:appreciate',
    'adhd:understand adhd:understand adhd:understand adhd:appreciate',
  ]);
});

test('the committed banks are what the builder makes', () => {
  const built = JSON.parse(JSON.stringify(build()));
  assert.deepEqual(loadBank(FILES.bank.file, FILES.bank.variable), built.bank);
  assert.deepEqual(loadBank(FILES.preview.file, FILES.preview.variable), built.preview);
});

test('the published bank holds reviewed questions only; the preview holds every question, labeled by part', () => {
  const { content } = build();
  const bank = loadBank(FILES.bank.file, FILES.bank.variable);
  const preview = loadBank(FILES.preview.file, FILES.preview.variable);
  const parts = (b) => [...b.daily.flatMap((d) => d.parts), ...b.unlimited];
  assert.ok(parts(bank).every((p) => p.review === 'reviewed'));
  assert.equal(preview.unlimited.length, content.questions.length);
  for (const d of preview.daily) {
    assert.deepEqual(d.parts.map((p) => p.label), ['Understand', 'Understand', 'Understand', 'Appreciate'], d.id);
    assert.equal(new Set(d.parts.map((p) => p.topic)).size, 1, d.id);
  }
  for (const p of parts(preview)) {
    assert.ok(p.researchShows && p.moral && p.sources.length, p.id);
    assert.ok(p.sources.every((s) => s.citation && /^https:\/\//.test(s.url)), p.id);
  }
});

test('at launch, reviewed questions make a valid bank, and a day already played never changes', () => {
  const { content } = build();
  const reviewed = content.questions.map((q) => ({ ...q, review: 'reviewed', reviewed_by: 'test' }));
  const first = buildBank(reviewed, content, { firstDay: '2027-01-04', today: '2027-01-04', committed: null, name: 'test' });
  assert.deepEqual(Fables.validateBank(first), { ok: true, errors: [] });
  const later = buildBank(reviewed, content, { firstDay: '2027-01-04', today: '2027-01-05', committed: first, name: 'test' });
  assert.deepEqual(later.daily[0], first.daily[0]);
});

test('the published site leaves out the preview, the content, and every draft', () => {
  const out = mkdtempSync(join(tmpdir(), 'insightfables-site-'));
  try {
    const { siteBuilder } = require('../fables-core/build-site.js');
    siteBuilder({ root: ROOT, bank: 'INSIGHTFABLES_BANK' }).buildSite('2026-12-01', out);
    assert.ok(existsSync(join(out, 'index.html')));
    for (const f of ['preview.html', join('puzzles', 'preview.js'), 'content']) assert.ok(!existsSync(join(out, f)), f);
    assert.ok(!readFileSync(join(out, 'puzzles', 'bank.js'), 'utf8').includes('"draft"'));
  } finally {
    rmSync(out, { recursive: true });
  }
});
