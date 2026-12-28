# QuizWhiz expansion plan

December 2026. Covers the new landing page, a large question library, developer role practice, quizzes and documentation from a GitHub repository, and quizzes from videos and other sources, all without an AI API key.

## 1. The short version

- **It can be done without an AI key.** Most questions should not come from AI at all. They come from checked facts, open question sets and code analysis, which are free, fast and don't invent answers.
- **AI is an optional extra, running on our own terms:** a small open model in the visitor's browser (free), or on a paid Render server.
- **Two things can't work exactly as described:** pulling captions from any YouTube link, and knowing *why* a team chose React. Section 5 gives the workable version of each.
- **The site stays on Vercel; a new "engine" runs on Render.** A free Render service sleeps when idle, which is fine for an analysis job and bad for a home page.

## 2. How it fits together

| Part | Runs on | Job |
|---|---|---|
| Website and live games | Vercel + Firebase (as today) | Everything people see |
| Question library | Files that ship with the website | Ready-made questions, sorted by topic and level |
| Library builder | Our build scripts, run by hand | Collects facts, writes questions, checks them, saves them as files |
| Engine | Render | Reads a GitHub repository, document or transcript; returns a quiz and documentation |
| Optional AI | Visitor's browser, later Render | Rewords questions and summaries; never decides the right answer |

**Storing questions in packs.** Questions are saved in files of 50. *Changed while building:* the first plan put these packs in the database. Shipping them with the site instead uses none of the free database's 50,000 daily reads, needs no extra rules or admin key, and opens faster. Loading happens in one file (`src/lib/library.ts`), so moving to a database later is a small change.

## 3. The question library

### Where questions come from

| Source | Covers | Licence | Use |
|---|---|---|---|
| Wikidata facts turned into questions | Films, Marvel, DC, anime, cartoons, sport, games, music, geography, history | CC0: free for any use | Main source of volume |
| Open Trivia DB, stored copy | 24 general categories, 5,299 checked questions | CC BY-SA 4.0: credit it, share changes alike | Kept in its own labelled packs |
| `lydiahallie/javascript-questions` | JavaScript | MIT | Yes, with credit |
| `sudheerj/reactjs-interview-questions` | React (question and answer, needs wrong options written) | MIT | Yes, with credit |
| `trimstray/test-your-sysadmin-skills` | Linux and servers, 284 questions, some unfinished | MIT | Yes, finished ones only |
| MMLU subsets | Computer security, machine learning, computer science | MIT | Yes, after review |
| Our own questions | Every developer role below | Ours | Main source for developer practice |

**Rejected:** The Trivia API (non-commercial only), DevOps Exercises (its licence bans commercial use and changes), and the LinkedIn skill quizzes (described as LinkedIn's own assessments, so the origin is a legal risk).

**Marvel, DC, anime and cartoons:** asking about names, casts, release years and characters is fine to plan on. Logos, posters, character art and studio branding are not: they need permission. Use our own icons and colours.

### How a fact becomes a question

1. Fetch facts, for example every Marvel film with its director, year and cast.
2. Keep well-known subjects only, measured by how many Wikipedia languages cover them.
3. Fill a question pattern: "Who directed *Black Panther*?"
4. Pick wrong answers of the same kind and era, so they are believable.
5. **Reject** it if a wrong answer is also true, the fact has two values, or the title gives the answer away.
6. Set the level from how well known the subject is, then adjust it using how often real players get it right.

### How much open data there is

Counted in Wikidata on 27 December 2026, well-known subjects only:

| Subject | Count | Subject | Count |
|---|---|---|---|
| Films | 1,923 | Footballers | 3,071 |
| Video games | 1,614 | Formula 1 drivers | 807 |
| TV series | 757 | Tennis players | 696 |
| Manga | 474 | Basketball players | 636 |
| Anime | 197 | Cricketers | 385 |
| DC characters | 306 | Marvel film universe entries | 51 |

That is about 10,900 subjects. At three to five questions each, a **first target of 30,000 questions** is realistic before music, geography, history and science. This is an estimate, not a count of finished questions.

A trial built six Marvel "who directed it" questions, all with the right director. It also showed what the checks must catch:
- 6 of 40 Marvel films have two directors, so one could appear as a "wrong" answer.
- 2 of 40 have conflicting release years.
- Some titles come back without an English name and need a second lookup.
- Comic characters seemed thin at first. They are filed under "Earth-616" in Wikidata; looking there gave 351 well-known ones.

**Result:** 39,989 questions in 39 topics, developer roles included. See [LIBRARY.md](LIBRARY.md) for counts, checks and known limits.

### Topics at launch

- **Entertainment:** Marvel, DC, films, TV, anime and manga, cartoons, video games, music, books
- **Sport:** football, cricket, basketball, tennis, Formula 1, Olympics
- **Knowledge:** geography, history, science, space, animals, mythology, art, politics, food, technology
- **Developer:** below

### Developer roles

Every role has three levels (basics, working knowledge, interview) and four question types: concept, "what does this code print", "find the bug or loophole", and "which would you choose, and why".

| Role | Core topics |
|---|---|
| Front end | HTML, CSS, JavaScript, TypeScript, React, accessibility, performance |
| Back end | HTTP, APIs, authentication, databases, caching, queues |
| Full stack | Both of the above, plus deployment and system design |
| Data analyst | SQL, statistics, spreadsheets, charts, experiments |
| Data engineer | Pipelines, warehouses, Spark, streaming, data modelling |
| AI analyst | Metrics, evaluation, prompting, reading model results |
| AI engineer | Machine learning basics, embeddings, retrieval, serving, evaluation |
| Cyber security | OWASP risks, cryptography basics, networks, incident response (defensive) |
| DevOps and cloud | Linux, Git, containers, CI, monitoring |
| Mobile, QA, product basics | Second wave |

Code-output questions are **run** before publishing, so the stored answer is what the code really prints.

## 4. Practice and learning

- **Practice:** pick topic, level and length; an explanation after every answer.
- **Learning path:** short lessons per role, each ending in a quiz.
- **Smart review:** missed questions return after 1, 3, 7 and 21 days.
- **Progress:** strength per topic and a daily streak. Guests can play; saving progress needs an account.
- **Daily challenge:** the same ten questions for everyone.
- **Report a question:** three reports hide it until it is reviewed.

Any library quiz can also be hosted live, using the game engine that already works.

## 5. Quizzes from your own material

### GitHub repository

A separate page. Paste a public link, or connect GitHub for private repositories with **read-only access to the ones you pick**.

1. The engine downloads one snapshot. It **never runs the code**.
2. It reads package files, imports, routes, database models, tests, scripts and settings.
3. It builds a list of facts, each tied to a file and line.
4. Facts become questions, and every answer links to the code that proves it.

| Quiz type | Example |
|---|---|
| Tech stack | "Which database does this project use?" |
| Structure | "Which file publishes a question to players?" |
| Features | "What happens if a player refreshes mid-question?" (needs optional AI or good docs) |
| Choices | "This project uses Next.js. What would plain React not give you by default?" |
| Interview | "Your project's rules block players from changing scores. Why does that matter?" |

**"Why React and not Next.js?"** Code shows *what* was chosen, never *why*. So:
- We write a comparison library of about 150 technologies: what each is good at, its limits, and when to pick the alternative.
- If the README or design notes state a reason, we quote it.
- Otherwise the page says "common reasons" and lets the owner add the real one. It never presents a guess as the team's reason.

**Documentation** comes from the same facts: overview, tech stack with the purpose of each dependency, folder map, architecture diagram, pages and API routes, data model, setup steps, scripts, names (never values) of settings, tests, comparisons with alternatives, and a list of gaps. Export as Markdown.

**Safety:** GitHub links only, size and time limits, secret-looking files skipped, snapshot deleted after analysis, private results visible to the owner only.

### YouTube

Fetching captions from any link on a server is not dependable: YouTube blocks most cloud servers, its official caption download needs edit rights on the video, and its developer policies bar unauthorised downloading. Instead:

1. Paste the link and the video plays on the page.
2. Copy the transcript with YouTube's own "Show transcript" button and paste it, or upload a caption file.
3. Later: connect your own channel to fetch captions for videos you own.

### Everything else

Pasted notes, PDF, Word, Markdown and article links. Text quizzes without AI use fill-in-the-blank, definitions, dates and true/false. Better wording needs the optional AI.

## 6. AI without an API key

| Option | Cost | Good for | Limits |
|---|---|---|---|
| **A. No AI** (facts and code analysis) | Free | Library, tech stack quizzes, documentation | Plainer wording |
| **B. Small model in the visitor's browser** | Free | Rewording, notes and transcripts | Large first download; needs a recent browser and a decent device |
| **C. Small model on Render** (ruled out: costs money) | About $85 a month | Works on every device | Minutes per quiz, one person at a time |

The free Render server has 512 MB of memory and a tenth of a processor, too small for a useful model.

**Recommendation:** build A first, then add B as an opt-in button. C is ruled out, because the project uses free services only.

### What the test showed

Two open models (Qwen3, Apache 2.0 licence) wrote three questions from a 150-word text on 27 December 2026, limited to one or two processor cores. One text only, and Render's processors may differ.

| Model | Cores | Time for 3 questions | Peak memory | Usable as written |
|---|---|---|---|---|
| Qwen3 1.7B | 1 | 76 s | 2.6 GB | Yes, after matching the answer letter to its option |
| Qwen3 1.7B | 2 | 52 s | 2.6 GB | Same |
| Qwen3 4B | 2 | 82 s | 5.4 GB | 3 of 3 |

- Quality is good enough for short texts: all quoted sentences were real.
- Speed is the problem. Ten questions would take roughly 3 to 5 minutes, for one person at a time.
- The $25 server (1 core, 2 GB) looks too small even for the smaller model without tuning. The $85 one (2 cores, 4 GB) should fit only the smaller model.
- So option C is poor value for live requests. It suits overnight jobs, such as drafting library questions for review.

**Rule for any AI output:** it must quote the sentence that proves the answer. If the quote is not in the source word for word, or the answer is not one of the options, the question is thrown away. People can still report the rest: a real quote does not guarantee a good question.

The current AI button needs a valid Google key. Once A and B work, that button and key are removed.

## 7. The landing page

Status: built, except sections 4 and 5, which wait for those features. See [UI_PLAN.md](UI_PLAN.md) for what was built and how it differs on a phone and a laptop.

**Idea: the page is a game you are already in.** Visitors answer a real question before they read a word about features.

Same palette: near-black, lime, magenta, white.

| Section | What happens |
|---|---|
| 1. Opening | A 3D host screen and phone. Tap an answer; the phone locks it, the big screen reveals it, the tiles tumble. |
| 2. How a game runs | Scrolling moves the camera through lobby, question, reveal and podium, using the real app screens. |
| 3. Topic wall | A deep, draggable wall of topics. Picking one starts a practice quiz. |
| 4. Developer practice | Choose a role; a code question appears that you can answer there. |
| 5. Your repository | Paste a GitHub link and watch files turn into questions. Shows a prepared example until you try your own. |
| 6. Finish | A join code box and one "Play now" button. |

**What each reference contributes**

| Reference | Idea taken |
|---|---|
| Henry Heffernan | A real working screen inside a 3D scene |
| Lusion | Weight and physics; objects that react to you |
| Active Theory | One continuous journey, not stacked blocks |
| Magic UI, Motion Primitives, Cult UI (all MIT) | Small details: number tickers, text reveals, panel transitions |
| React Bits (MIT + Commons Clause) | Fine in our site; can't be resold as components |
| 21st.dev | Ideas only, or check each component's licence |

We take ideas and rebuild them in our style. We don't copy anyone's layout or artwork.

**Claims to remove.** Today's page promises weekly global ranks, badges, "sub-millisecond latency" and "uptime 99.9%". None is real. The new page shows only what works.

**Limits:** main text appears before the 3D loads; 3D loads separately and never blocks the buttons; a still image for weak devices and for people who turn off motion; everything usable by keyboard; phones get a lighter scene.

## 8. Build order

Each step ends with something live and tested.

| Step | Delivers | Done when |
|---|---|---|
| 0. Proof | Test the small model and a sample of generated questions | **Done**: results in sections 3 and 6 |
| 1. Library | Packs, builder, checks, topic and level picker | **Done**: 1 clear error in each of two samples (100 and 110 questions), both fixed; quizzes load without Open Trivia DB |
| 2. Developer practice | Roles, levels, code questions, explanations | **Done**: nine roles, 433 questions, every runnable snippet matches its answer |
| 3. Landing page | The new page above | Smooth on a mid-range phone; works with motion off |
| 4. Repository quiz and docs | Engine on Render, public links | Correct on QuizWhiz and four other projects |
| 5. Learning | Progress, review schedule, daily challenge | Missed questions return on the right day |
| 6. Notes, PDFs, transcripts, browser AI | Section 5's other sources | Every answer traceable to its source |
| 7. Private repositories | GitHub connection | Access can be removed and data deleted |

The library comes before the landing page so the page shows real things.

## 9. What is needed from the owner

- **Nothing paid.** This is a personal project. Every step must run on the free Render service, free Vercel hosting and the free Firebase plan. Anything that can be worked out beforehand is shipped as files, so it needs no server.
- **Render:** the free service.
- **GitHub App:** free, needed for step 7 and to lift GitHub's limit of 60 anonymous requests an hour. It has a private key, but it is not an AI key.
- **Database rules:** one more publish, for progress records (step 5). The library doesn't need it.
- **Decision:** will QuizWhiz ever charge money or show ads? It affects which sources are safe.

## 10. Main risks

| Risk | Answer |
|---|---|
| Wrong or dull questions at scale | Automatic checks, sampling, player reports, difficulty from real results |
| Open facts are wrong or outdated | Store source and date; avoid "current" facts such as records |
| Free limits reached | Packs, caching, a daily limit per person on analysis |
| 3D makes the page slow | Fixed size budget; text first; still-image fallback |
| Someone submits a hostile repository | Never run code; strict limits; isolated temporary folder |

## 11. Sources

- Render [compute plans](https://render.com/docs/compute-plans) and [prices as listed by Tray](https://tray.ai/blog/render-pricing/). Render's own price page could not be opened from here, so confirm prices before buying.
- YouTube [caption download](https://developers.google.com/youtube/v3/docs/captions/download), [developer policies](https://developers.google.com/youtube/terms/developer-policies) and [cloud blocking](https://pypi.org/project/youtube-transcript-api)
- Firebase [free limits](https://firebase.google.com/docs/firestore/pricing); GitHub [request limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api)
- Licences: [Wikidata](https://www.wikidata.org/wiki/Wikidata:Licensing), [Open Trivia DB](https://opentdb.com/api_config.php), [JavaScript questions](https://github.com/lydiahallie/javascript-questions), [React questions](https://github.com/sudheerj/reactjs-interview-questions), [sysadmin questions](https://github.com/trimstray/test-your-sysadmin-skills), [MMLU](https://huggingface.co/datasets/cais/mmlu), [React Bits](https://github.com/DavidHDev/react-bits), [Magic UI](https://github.com/magicuidesign/magicui), [Motion Primitives](https://github.com/ibelick/motion-primitives), [Cult UI](https://github.com/nolly-studio/cult-ui)
- Browser AI support: [web.dev](https://web.dev/blog/webgpu-supported-major-browsers)
- Design: [Lusion on Awwwards](https://awwwards.com/case-study-for-lusion-by-lusion-winner-of-site-of-the-month-may.html), [Active Theory on Awwwards](https://www.awwwards.com/sites/active-theory-v6), [work based on Henry Heffernan's site](https://discourse.threejs.org/t/3d-portfolio-inspired-by-henry-heffernans-portfolio/84457). The three sites themselves could not be opened from here.
