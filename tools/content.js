// Reads and checks InsightFables content: content/types.yml, parts.yml, topics.yml, styles.yml,
// sources.yml, and every file in content/questions/. The build stops on any problem, listing all.
//
// Every question needs:
//   - a unique id; a known type, topic, style, and part (one of its type's parts)
//   - a prompt, three or four choices with exactly one best: true, and research_shows
//   - at least one source, every source id known
//   - a review field, draft or reviewed; a reviewed question names its reviewer and cites no source
//     marked verified: no
// And, from the tone and source rules, no question may contain:
//   - a percentage (prevalence and rates are left out)
//   - "superpower", famous-person framing, or medication and treatment names
//   - a line saying someone in a scene has a condition ("has ADHD"): the game is awareness, not diagnosis
// Every source needs an id, title, organization, year, https url, a verified status, and the date
// it was checked (unless it is marked verified: no).
'use strict';
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const { parseYaml } = require('./yaml.js');

const ROOT = join(__dirname, '..');
const REVIEW = ['draft', 'reviewed'];
const VERIFIED = ['yes', 'partial', 'no'];
const BANNED = [
  [/\d\s*%|\bpercent\b/i, 'no percentages or prevalence figures'],
  [/\bsuper\s*-?\s*powers?\b/i, 'never frame a condition as a "superpower"'],
  [/\bfamous\b/i, 'no famous-person framing'],
  [/\b(medication|medicine|stimulants?|methylphenidate|amphetamine|adderall|ritalin|atomoxetine)\b/i, 'no claims about medication or treatment'],
];
// In the scene and its choices (what the player reads about the people in it).
const DIAGNOSIS = /\b(has|have|had|probably has|might have|may have|must have)\s+(ADHD|dyslexia|autism|a disorder|a condition)\b/i;

function read(file) {
  return parseYaml(readFileSync(file, 'utf8'), file.replace(`${ROOT}/`, ''));
}

function loadContent(root = ROOT) {
  const dir = join(root, 'content');
  const errors = [];
  const list = (name) => read(join(dir, name)) ?? [];
  const types = list('types.yml');
  const parts = list('parts.yml');
  const topics = list('topics.yml');
  const styles = list('styles.yml');
  const sources = list('sources.yml');
  const questions = readdirSync(join(dir, 'questions')).filter((f) => f.endsWith('.yml')).sort()
    .flatMap((f) => (read(join(dir, 'questions', f)) ?? []).map((q) => ({ ...q, file: `content/questions/${f}` })));

  const ids = (xs) => new Set(xs.map((x) => x.id));
  const [typeIds, partIds, topicIds, styleIds] = [ids(types), ids(parts), ids(topics), ids(styles)];
  for (const t of types) {
    if (!t.id || !t.name || !t.badge) errors.push(`types.yml: every type needs id, name and badge (${t.id ?? '?'})`);
    for (const p of t.parts ?? []) if (!partIds.has(p.id) || !(p.count > 0)) errors.push(`types.yml ${t.id}: part "${p.id}" must be in parts.yml, with a count`);
  }
  for (const p of parts) if (!p.id || !p.name) errors.push(`parts.yml: every part needs id and name (${p.id ?? '?'})`);
  for (const t of topics) if (!t.id || !t.name || !t.badge) errors.push(`topics.yml: every topic needs id, name and badge (${t.id ?? '?'})`);
  for (const s of styles) if (!s.id || !s.name || !s.lead || !s.ask || !s.level) errors.push(`styles.yml: every style needs id, name, lead, ask and level (${s.id ?? '?'})`);

  const sourceById = new Map();
  for (const s of sources) {
    const where = `sources.yml ${s.id ?? '(no id)'}`;
    if (!s.id) { errors.push(`${where}: no id`); continue; }
    if (sourceById.has(s.id)) errors.push(`${where}: the id is used twice`);
    sourceById.set(s.id, s);
    if (!s.title || !s.organization || !s.year) errors.push(`${where}: needs title, organization and year`);
    if (!/^https:\/\//.test(s.url ?? '')) errors.push(`${where}: needs a url starting with https://`);
    if (!VERIFIED.includes(s.verified)) errors.push(`${where}: verified must be yes, partial or no`);
    if (s.checked && !/^\d{4}-\d{2}-\d{2}$/.test(String(s.checked))) errors.push(`${where}: checked must be a date, YYYY-MM-DD`);
    if (s.verified !== 'no' && !s.checked) errors.push(`${where}: needs the date it was checked`);
  }

  const seen = new Set();
  for (const q of questions) {
    const where = `${q.file} ${q.id ?? '(no id)'}`;
    if (!q.id) errors.push(`${where}: no id`);
    else if (seen.has(q.id)) errors.push(`${where}: the id is used twice`);
    seen.add(q.id);
    const type = types.find((t) => t.id === q.type);
    if (!type) errors.push(`${where}: unknown type "${q.type}"`);
    if (!topicIds.has(q.topic)) errors.push(`${where}: unknown topic "${q.topic}"`);
    if (!styleIds.has(q.style)) errors.push(`${where}: unknown style "${q.style}"`);
    if (type?.parts && !type.parts.some((p) => p.id === q.part)) errors.push(`${where}: part must be one of ${type.parts.map((p) => p.id).join(', ')}`);
    if (!q.prompt) errors.push(`${where}: no prompt`);
    const choices = Array.isArray(q.choices) ? q.choices : [];
    if (choices.length < 3 || choices.length > 4) errors.push(`${where}: needs three or four choices`);
    if (choices.filter((c) => c?.best === true).length !== 1) errors.push(`${where}: exactly one choice must have best: true`);
    if (choices.some((c) => !c?.text)) errors.push(`${where}: every choice needs text`);
    if (new Set(choices.map((c) => c?.text)).size !== choices.length) errors.push(`${where}: two choices are the same`);
    if (!q.research_shows) errors.push(`${where}: no research_shows explanation`);
    const cited = Array.isArray(q.sources) ? q.sources : [];
    if (!cited.length) errors.push(`${where}: no source`);
    for (const id of cited) if (!sourceById.has(id)) errors.push(`${where}: unknown source "${id}"`);
    if (!('review' in q)) errors.push(`${where}: no review field`);
    else if (!REVIEW.includes(q.review)) errors.push(`${where}: review must be draft or reviewed`);
    if (q.review === 'reviewed') {
      if (!q.reviewed_by) errors.push(`${where}: a reviewed question needs reviewed_by`);
      for (const id of cited) if (sourceById.get(id)?.verified === 'no') errors.push(`${where}: cites ${id}, which is not verified yet`);
    }
    const text = [q.prompt, q.ask, q.research_shows, q.note, ...choices.map((c) => c?.text)].filter(Boolean).join(' ');
    for (const [re, rule] of BANNED) if (re.test(text)) errors.push(`${where}: ${rule} ("${re.exec(text)[0]}")`);
    const scene = [q.prompt, ...choices.map((c) => c?.text)].filter(Boolean).join(' ');
    if (DIAGNOSIS.test(scene)) errors.push(`${where}: awareness, not diagnosis: never say someone in a scene has a condition ("${DIAGNOSIS.exec(scene)[0]}")`);
  }
  return { types, parts, topics, styles, sources, questions, sourceById, errors };
}

module.exports = { loadContent, ROOT };
