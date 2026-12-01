# InsightFables content

> **Spoiler notice:** the puzzles and their answers are open content, and you're welcome to browse them. Reading ahead will spoil your own fun, so play first: [play InsightFables](https://collegeville.github.io/InsightFables/).

Every question lives here, one entry per question, in plain YAML you can edit on github.com. A new topic or type is new data, not new code.

- `types.yml`: puzzle types. In Their Shoes is the first; its days have parts (3 Understand, then 1 Appreciate).
- `parts.yml`: the part names players see. Rename them here.
- `topics.yml`: topics (ADHD, dyslexia), each with the badge every puzzle shows.
- `styles.yml`: scene and assumption check.
- `sources.yml`: every source, with its link, the date it was checked, and whether it was verified.
- `questions/`: one file per topic.

## A question

```yaml
- id: adhd-001                 # never change it once the question is published
  type: in-their-shoes
  topic: adhd                  # adhd | dyslexia
  part: understand             # understand | appreciate
  style: scene                 # scene | assumption-check
  prompt: >
    The scene, or the common belief, that the player reads.
  choices:                     # three or four; exactly one has best: true. The game shuffles them.
    - text: "The most helpful and understanding response."
      best: true
    - text: "An understandable first reaction."
  research_shows: >
    What might be going on instead, in our own words, naming what the source says.
  sources: [nimh-adhd, jan-adhd]
  moral: One line to remember.
  review: draft                # draft | reviewed
  reviewed_by: ""              # name or role, once reviewed
```

## Rules the build enforces

`node tools/build-bank.js` (and every test run) stops with a list of problems if any question:

- has no source, cites an unknown source, or has no `review` field;
- has an unknown type, topic, part or style, a repeated id, not three or four choices, or not exactly one best choice;
- is marked `reviewed` without `reviewed_by`, or cites a source marked `verified: no`;
- contains a percentage, "superpower", famous-person framing, or medication or treatment names;
- says someone in a scene has a condition ("has ADHD"): the game is awareness, not diagnosis.

## Rules for writers

1. Every question traces to a named published source, shown in the explanation, in our own words. No popular articles or blogs as sources.
2. Only the settled core. Left out for ADHD: late-onset ADHD, emotional dysregulation as a core symptom, defining functional impairment, causes, prevalence, and treatment. Left out for dyslexia: prevalence, any creativity advantage, the IQ-discrepancy framing and diagnostic details, treatment, colored lenses and vision claims, and causes beyond the IDA 2025 definition. Dysgraphia, dyscalculia and auditory processing disorder are not covered; autism waits for qualified reviewers.
3. Response advice only where an approved source supports it (for ADHD, the Job Accommodation Network's ideas). Dyslexia stays assumption checks until a source supports response advice.
4. Wrong choices are understandable first reactions, and the explanation says gently what might be going on. Characters are generic: a colleague, a friend, a family member.
5. Appreciate never replaces support or minimizes difficulty: no "superpower", no "better at" for a group, and always "many people without it do too".
