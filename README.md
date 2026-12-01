# InsightFables

What the research shows about people, beyond what we assume. A daily puzzle about research-backed understanding of human behavior, where published research is ahead of common belief. Part of the Fables family, built on [FablesCore](https://github.com/Collegeville/FablesCore).

> **Spoiler notice:** the puzzles and their answers are open content, and you're welcome to browse them. Reading ahead will spoil your own fun, so play first: [play InsightFables](https://collegeville.github.io/InsightFables/).

InsightFables is for awareness and understanding, never for grading. It is not medical advice or a diagnosis; for questions about a condition, talk with a health care professional.

## Status: in progress, not public

Every question is a draft. The game does not go live until (1) there are enough reviewed questions (see Launching) and (2) the scenes and tone, including the Appreciate part, have been reviewed by someone with real expertise, such as a clinician or someone with lived experience. Until a reviewed daily puzzle exists, the **Publish** workflow runs the tests and deploys nothing.

## How it plays

The first puzzle type is **In Their Shoes**: understanding another person's experience. Each day is about one topic, shown on a small badge:

- **Understand** (three questions): everyday moments, and the most helpful and understanding response.
- **Appreciate** (one question): noticing and supporting a person's strengths, never instead of support.

Questions are **scenes** (a moment at work, with a friend, at home) or **assumption checks** (a common belief: what does the research show?). After each, **What research shows** explains what might be going on, with its source and a link. The results screen carries the awareness note, and a shared result shows only the topic badge and the squares, one row per part.

Topics so far: **ADHD** and **Dyslexia**. Later types (Study Smarter, Spot the Spin, How Your Mind Works) are new data in `content/`, with no code changes.

## Reviewing questions (GitHub Desktop)

1. In GitHub Desktop, choose the **InsightFables** repository and the branch you were told.
2. Choose **Repository > Show in Finder** and double-click **`preview.html`**. It plays every question, drafts included, marked "Draft, not yet reviewed", and keeps its results apart from the real game. **Unlimited** has every question, one at a time.
3. To edit a question, open its file in `content/questions/` (in any text editor, or on github.com with the pencil icon). The format and the rules are in [content/README.md](content/README.md).
4. When a question has been reviewed, change `review: draft` to `review: reviewed`, and put the reviewer's name or role in `reviewed_by`.
5. Ask Claude to rebuild the bank (`node tools/build-bank.js`), which checks every rule. Then commit in GitHub Desktop.

## Sources

[content/sources.yml](content/sources.yml) lists every source with its link, the date it was checked, and whether it was verified. A reviewed question cannot cite a source marked `verified: no`.

**Recheck every source at least twice a year.** ADHD is an active research area: recheck the World Federation of ADHD consensus statement twice a year and whenever a new edition appears (a standing committee is being set up to update it). Update each `checked` date as you go.

## Launching

1. **Enough reviewed questions.** Each day takes three Understand questions and one Appreciate question on one topic. The family standard is 13 weeks of daily puzzles built ahead: 91 days, so **273 reviewed Understand questions and 91 Appreciate questions (364 in all)**, spread across the topics. A smaller start works, because FablesCore replays the collection once new days run out, but players see repeats sooner. Every reviewed question is also an Unlimited puzzle, so the Unlimited floor of 100 is met at 100 reviewed questions.
2. **Expert review** of the scenes and tone, including the Appreciate part.
3. **Set `LAUNCH_DAY`** in `tools/build-bank.js` to a Monday, and rebuild the bank.
4. **One-time GitHub settings:** **Settings > Pages**, source **GitHub Actions**; and **Settings > Actions > General > Workflow permissions**, allow GitHub Actions to create and approve pull requests (for FablesCore updates).
5. Change the game's `status` to `live` in the Collegeville site's `_data/games.yml`, link its row in the org profile, set `active: true` in FablesCore's `registry.json`, and add the repo to FablesCore's notify token.

## Publishing and FablesCore

`.github/workflows/publish.yml` tests, then builds `dist/` with only reviewed daily puzzles through today, and deploys to GitHub Pages every day and on every push to `main`, but only once `tools/ready.js` finds a reviewed daily puzzle. `preview.html`, `puzzles/preview.js` and `content/` are never published. The `fables-core` folder is FablesCore, kept current by the **Update FablesCore** workflow.

## Tests

`npm test` (Node 20 or later): the content reader; every content rule, including the tone rules; the day plan (one topic, three Understand then one Appreciate); the committed banks matching the content; the published bank holding reviewed questions only; launch-day behavior; and the published site leaving out the preview, the content and every draft.

## License

Code is under the [MIT License](LICENSE). Documents, written content (scenes, questions and explanations), images, audio, and video are under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); see [LICENSE-CONTENT](LICENSE-CONTENT). © 2026 Michael A. Heroux.

## Image policy

No photos or likenesses of any real person, living or dead, appear in this repo or on anything built from it. All images are created together with Claude, so Michael A. Heroux owns them and they are licensed CC BY 4.0. The only exception is Michael himself: his standard professional portrait and an occasional informal photo. Any other exception needs Michael's explicit approval for that specific case. Future contributors, including AI coding sessions, must follow this policy.
