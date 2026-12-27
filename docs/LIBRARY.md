# The question library

39,913 questions in 30 topics, each marked easy, medium or hard. They ship with the website as files in `public/library/`, so opening a quiz needs no database, no AI and no outside service.

## What is in it

| Group | Topics (questions) |
|---|---|
| Entertainment | Marvel (1,656), DC (1,289), movies (2,699), TV (2,596), anime and manga (2,604), cartoons (2,508), video games (3,573), music (2,923), books (2,517) |
| Sport | Football (2,400), cricket (745), basketball (1,430), tennis (1,154), Formula 1 (835), Olympics (122), all sports (176) |
| Knowledge | General (464), geography (2,601), history (1,070), science and space (1,402), animals (99), mythology (890), art (1,395), food (671), politics (74), maths (77), computers (229), tech companies (437), cars (1,199), board games (78) |

34,757 are generated from facts and 5,156 are copied from Open Trivia DB. Some facts appear in two topics, such as a Marvel film in Movies.

**Thin topics:** animals, politics, maths and board games only have copied questions, so regular players will see repeats.

## Where questions come from

| Source | Licence | Files |
|---|---|---|
| [Wikidata](https://www.wikidata.org) facts, turned into questions by our scripts | CC0 | names containing `-w` |
| [Open Trivia DB](https://opentdb.com), stored copy with unsuitable and dated questions removed | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | names containing `-o` |

Keep the two apart. Changed versions of the `-o` files must stay under CC BY-SA 4.0, and the Play page must keep its credit line.

## Rebuilding

```bash
npm run library:fetch
```

```bash
npm run library:build
```

```bash
npm test
```

- **Fetching** saves raw facts in `.library-cache/` (not in Git) and skips what it already has. A full fetch takes around half an hour. If a subject reports `FAILED`, run it again.
- **Building** takes about 15 seconds and replaces everything in `public/library/`.
- **Previewing** one topic without changing any files:

```bash
SHOW=10 node scripts/library/build.mjs marvel
```

## Where to change things

| File in `scripts/library/` | Holds |
|---|---|
| `subjects.mjs` | Which facts to fetch, and how well known a subject must be |
| `recipes.mjs` | The questions each topic asks, and facts to leave out |
| `facts.mjs` | How wrong answers are chosen |
| `quality.mjs` | Checks every question must pass |
| `topics.mjs` | Topic names, groups and which copied categories they include |

The website side is `src/lib/library.ts` (loading) and `src/lib/game/pick.ts` (choosing: prefers questions this device hasn't seen and mixes question types).

## Quality

Every question is checked for four different options, missing names, unsuitable words, overlapping options and answers given away by the question. Wrong answers are matched by era and fame, and never include another recorded right answer.

Two random samples were read by Claude and judged from its own knowledge, not looked up:

| Sample | Clear errors | Arguable |
|---|---|---|
| 100 questions | 1 (a co-creator of Superman's parents offered as a wrong answer) | 1 |
| 110 questions, after fixing the first | 1 (a copied question that a newer car had made false) | 2 |

So expect roughly 1 wrong question in 100, a few hundred in total. Known weak spots:

- **Missing facts.** If Wikidata doesn't list that a player was at a club, that player can appear as a wrong answer.
- **Levels are estimates**, based on how famous the subject is, not on how real players score.
- **Facts are from December 2026.** Questions about "current" things are avoided, but rebuild once or twice a year.
