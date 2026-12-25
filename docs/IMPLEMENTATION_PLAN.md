# QuizWhiz: audit and implementation plan

December 2026. Written after reading the code, running it against the Firebase emulator and checking the live site.

## 1. What was broken

| # | Problem | Evidence | Effect |
|---|---|---|---|
| 1 | `/play/[quizId]` read `params` without awaiting it (required since Next 15) | Live page returned a redirect to `/play/game?quizId=undefined` | **Nobody could join by code** |
| 2 | Joining incremented a counter on the quiz document, which the rules only let the owner write | `joinQuiz` against `firestore.rules` | Join rejected for every non-host |
| 3 | `/join` used `motion` without importing it | `tsc`, reproduced in a browser | Any join error crashed the page |
| 4 | Quick-play AI read `data.questions`; the API returns `data.data` | `createAIQuickQuiz` | Custom AI quiz always failed |
| 5 | The editor ran `parseInt()` on the *text* of the right answer | `edit/client.tsx` | AI questions saved with option A as "correct" |
| 6 | "Create quiz" sent hosts to a lobby that only knows mock data | `/quiz/[id]/lobby` | Endless "Loading..." |
| 7 | Correct answers were publicly readable, and players could write their own score | `firestore.rules`, `questions` | Cheating took one console command |
| 8 | Points ignored speed and streaks never changed | `submitAnswerSecure` | README promised a scoring system that did not exist |
| 9 | Answers needed a Cloud Function (paid Firebase plan, separate deploy) | `submitAnswer` | No function, no game |
| 10 | Timers compared the host's clock with each phone's clock | `Date.now()` on both sides | A phone 10 s off lost 10 s |
| 11 | Every player listened to every other player | `subscribeToParticipants` | Reads grow with players squared; 100 players could pass the free daily quota in one game |
| 12 | Only pre-approved accounts could open the dashboard | `AdminLayout`, `admins` rules | New hosts were signed out in a loop |
| 13 | OpenTDB retries fired at once, but it allows one call per 5 s | `trivia-service.ts` | Small categories always failed |
| 14 | `gemini-2.5-flash` was shut down on 1 Dec 2026 | Google deprecations page | AI relies on temporary auto-routing |
| 15 | 22 type errors hidden by `ignoreBuildErrors` | `tsc --noEmit` | Problems 1 and 3 shipped |
| 16 | The OTP endpoint emailed any text to any address | `/api/auth/send-otp` | Usable for phishing from your Gmail |

## 2. What other quiz products do

| Product | Worth copying | Decision |
|---|---|---|
| Kahoot! | Points fall to half over the timer; flat, capped streak bonus | Same curve, capped streak bonus |
| Kahoot! accuracy mode | Points without time pressure | "Speed bonus" switch |
| Wayground (was Quizizz) | Less button-mashing, self-paced practice | Solo practice with answer review |
| ClassQuiz, Razzia, Fuiz | Free, no accounts for players | Kept: code and nickname only |

## 3. Architecture decision: the host is the referee

Answers no longer pass through a Cloud Function.

1. The question bank (with answers) is readable only by the quiz owner.
2. The host's browser publishes one question at a time, without the answer.
3. Players write only their own answer, once, stamped with the **server's** time. Rules reject late, repeated or edited answers and any score change.
4. The host's browser scores the round and publishes the result.

Free Firebase plan, no server secrets, and players cannot see answers or change scores. Reads grow in line with players. The trade-off: the game pauses if the host closes the tab, and resumes when they reopen it.

## 4. Phases

1. **Working state**: problems 1-6, 12, 15.
2. **Game engine**: problems 7-11, unit and rules tests.
3. **Question sources**: problems 13, 14; explanations; questions from pasted notes; true/false.
4. **Features**: solo practice, difficulty and length, double points, streaks, late join, remove player, play along, auto-advance, avatars, keyboard control, question report and CSV.
5. **Design**: same palette (`#050505`, `#ccff00`, `#b00b69`, white), new layouts. Desktop landing page kept.
6. **Release**: multi-browser test, preview, then production.

## 5. Not in this round

Team mode, images in questions, multi-select and typed answers, scheduled homework quizzes, server-verified OTP.
