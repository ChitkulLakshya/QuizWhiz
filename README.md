<div align="center">

```
╔══════════════════════════════════════════════════════════════════╗
║                                                                  ║
║      ██████╗ ██╗   ██╗██╗███████╗██╗    ██╗██╗  ██╗██╗███████╗  ║
║     ██╔═══██╗██║   ██║██║╚══███╔╝██║    ██║██║  ██║██║╚══███╔╝  ║
║     ██║   ██║██║   ██║██║  ███╔╝ ██║ █╗ ██║███████║██║  ███╔╝   ║
║     ██║▄▄ ██║██║   ██║██║ ███╔╝  ██║███╗██║██╔══██║██║ ███╔╝    ║
║     ╚██████╔╝╚██████╔╝██║███████╗╚███╔███╔╝██║  ██║██║███████╗  ║
║      ╚══▀▀═╝  ╚═════╝ ╚═╝╚══════╝ ╚══╝╚══╝ ╚═╝  ╚═╝╚═╝╚══════╝  ║
║                                                                  ║
║           ⚡ Real-Time AI-Powered Quiz Platform ⚡               ║
║                                                                  ║
╚══════════════════════════════════════════════════════════════════╝
```

[![Next.js](https://img.shields.io/badge/Next.js-16-black?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Firebase](https://img.shields.io/badge/Firebase-Firestore-FFCA28?style=for-the-badge&logo=firebase&logoColor=black)](https://firebase.google.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Google Gemini](https://img.shields.io/badge/Google_Gemini-AI-4285F4?style=for-the-badge&logo=google&logoColor=white)](https://ai.google.dev/)

---

**QuizWhiz** is a real-time, serverless quiz platform designed for interactive events and classroom assessments.  
Create custom quizzes, manage live sessions, and synchronize game state across hundreds of devices —  
all with AI-powered question generation and zero participant sign-ups.

</div>

---

## 📋 Table of Contents

```
┌──────────────────────────────────────────┐
│                                          │
│   01. ❓  Problem Statement              │
│   02. ✨  Key Features                   │
│   03. 🛠️  Tech Stack                     │
│   04. 🏗️  System Architecture            │
│   05. 📂  Project Structure              │
│   06. 🚀  Getting Started                │
│   07. ☁️  Deployment                     │
│   08. 🤝  Contributing                   │
│   09. 👥  Contributors                   │
│                                          │
└──────────────────────────────────────────┘
```

---

## ❓ Problem Statement

```
┌─────────────────────────────────────────────────────────────────────────┐
│                                                                         │
│  Organizing live quizzes for university clubs, tech events, or large    │
│  gatherings often involves either:                                      │
│                                                                         │
│     ❌  Manual scoring  →  Slow and error-prone                         │
│     ❌  Enterprise software  →  Expensive and complex                   │
│                                                                         │
│  QuizWhiz solves this by providing a lightweight, scalable solution     │
│  with real-time state sync and automated scoring — no participant       │
│  registration required.                                                 │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## ✨ Key Features

**Playing**
- Join with a six-digit code, link or QR code. No account needed.
- Pick a nickname and avatar. A refresh or lost connection keeps your seat and score.
- Practise alone or host from a built-in library of about 40,000 questions in 39 topics, at three levels. Nine of the topics are developer roles, with code questions. See [docs/LIBRARY.md](docs/LIBRARY.md).
- Type any other subject and the AI writes the questions.

**Hosting**
- One quiz editor: 2 to 4 answers, true or false, time limits, double points and explanations.
- AI drafts questions from a topic or from pasted notes. You review them before hosting.
- Speed bonus, streak bonus, late joining and automatic advance can each be switched off.
- Remove players, play along, or run the game from a keyboard or presentation clicker.
- Reports show accuracy per question and export to CSV.

**Fair play**
- Players never receive the answer key, and Firestore rules accept one answer per question, inside the time limit, stamped with server time.

---

## 🛠️ Tech Stack

| Layer | Technology |
|:---|:---|
| **Frontend** | Next.js 16 (App Router), React 19, TypeScript |
| **Styling** | Tailwind CSS, Radix UI |
| **AI** | Google Genkit, Gemini API |
| **Database** | Firebase Firestore |
| **Auth** | Firebase Authentication (Google, email, anonymous guests) |
| **Hosting** | Vercel |

---

## 🏗️ System Architecture

The host's browser is the referee, so the game runs on Firebase's free plan with no Cloud Functions.

```mermaid
sequenceDiagram
    participant H as Host browser
    participant F as Firestore
    participant P as Players
    H->>F: Publish question (no answer)
    F->>P: Question and server start time
    P->>F: Own answer, once
    Note over F: Rules check phase, time and option
    H->>F: Close question, then read all answers
    H->>F: Write scores, reveal answer, top 5
    F->>P: Result and rank
```

If the host closes the tab, the game pauses and resumes when they reopen it. The reasoning is in [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md).

### Firestore Data Model

| Path | Who can read | Contents |
|:---|:---|:---|
| `quizzes/{id}` | Anyone with the id or code | Title, code, status, current question, reveal, standings |
| `quizzes/{id}/questions/{id}` | Host only | Questions **with** answers |
| `quizzes/{id}/participants/{uid}` | Host and that player | Name, avatar, answers, score |

---

## 📂 Project Structure

```
src/
├── app/
│   ├── play/            Topic picker and solo practice
│   ├── play/game/       Live game: the owner hosts, everyone else plays
│   ├── join/            Enter a code
│   ├── host/create/     Quiz editor (?quizId= to edit)
│   ├── host/report/     Results and CSV export
│   ├── admin/           Your quizzes
│   └── api/             AI generation and email
├── components/game/     Host, player and solo screens
├── lib/game/            Engine, scoring, clock, question checks, reports
└── ai/                  Genkit prompt and model list
firestore.rules          Database security rules
tests/                   Unit and rules tests
```

---

## 🚀 Getting Started

You need Node.js 22 or newer.

```bash
git clone https://github.com/ChitkulLakshya/QuizWhiz.git
cd QuizWhiz
npm install
cp .env.local.example .env.local
npm run dev
```

The app runs at **http://localhost:9002**. To use a real project, set these in `.env.local`:

| Variable | Purpose |
|:---|:---|
| `NEXT_PUBLIC_FIREBASE_*` | Firebase web app settings |
| `GOOGLE_GENAI_API_KEY` | AI question writing |
| `GEMINI_MODEL` | Optional. Use a different Gemini model without a code change |
| `GMAIL_*`, `ADMIN_EMAIL` | Optional. Sign-up codes and support email |
| `NEXT_PUBLIC_API_ORIGIN` | Optional. Site that the Android and desktop apps call for AI |

### Local Firebase and tests

```bash
npx firebase-tools emulators:start --project demo-quizwhiz   # needs Java
npm run seed:demo     # demo host and quizzes
npm test              # scoring, questions, editor, reports
npm run test:rules    # security rules, needs the emulator
npm run typecheck
```

---

## ☁️ Deployment

1. Connect the repository to Vercel and add the variables above. Pushes to `main` deploy.
2. In Firebase Authentication, turn on the **Anonymous**, **Google** and **Email/Password** providers, and add your domain to the authorised domains.
3. Deploy the security rules: `npx firebase-tools deploy --only firestore:rules`

When updating a live site, deploy the app first and the rules second.

---

## 🤝 Contributing

```
┌──────────────────────────────────────────────────────┐
│                                                      │
│   1.  🍴  Fork the repository                        │
│   2.  🌿  Create a feature branch                    │
│       git checkout -b feature/amazing-feature        │
│   3.  💾  Commit your changes                        │
│       git commit -m 'Add amazing feature'            │
│   4.  📤  Push to the branch                         │
│       git push origin feature/amazing-feature        │
│   5.  🔀  Open a Pull Request                        │
│                                                      │
│   Please ensure all code is properly typed with      │
│   TypeScript and includes relevant error handling.   │
│                                                      │
└──────────────────────────────────────────────────────┘
```

---

## 👥 Contributors

<div align="center">

```
╔══════════════════════════════════════════════════════════════════════════╗
║                          MEET THE TEAM                                  ║
╚══════════════════════════════════════════════════════════════════════════╝
```

<table>
  <tr>
    <td align="center" width="300">
      <a href="https://github.com/ChitkulLakshya">
        <img src="https://github.com/ChitkulLakshya.png" width="120" height="120" style="border-radius:50%;" alt="Lakshya Chitkul"/>
        <br />
        <b>Lakshya Chitkul</b>
      </a>
      <br />
      <sub>Project Lead · Core Architecture</sub>
      <br /><br />
      <a href="https://github.com/ChitkulLakshya">
        <img src="https://img.shields.io/badge/GitHub-ChitkulLakshya-181717?style=flat-square&logo=github" />
      </a>
    </td>
    <td align="center" width="300">
      <a href="https://github.com/prem22k">
        <img src="https://github.com/prem22k.png" width="120" height="120" style="border-radius:50%;" alt="Prem Sai Kota"/>
        <br />
        <b>Prem Sai Kota</b>
      </a>
      <br />
      <sub>AI Generation · Auth · Deployment</sub>
      <br /><br />
      <a href="https://github.com/prem22k">
        <img src="https://img.shields.io/badge/GitHub-prem22k-181717?style=flat-square&logo=github" />
      </a>
    </td>
    <td align="center" width="300">
      <a href="https://github.com/eesha264">
        <img src="https://github.com/eesha264.png" width="120" height="120" style="border-radius:50%;" alt="Eeshitha Gone"/>
        <br />
        <b>Eeshitha Gone</b>
      </a>
      <br />
      <sub>UI/UX Design · Animations</sub>
      <br /><br />
      <a href="https://github.com/eesha264">
        <img src="https://img.shields.io/badge/GitHub-eesha264-181717?style=flat-square&logo=github" />
      </a>
    </td>
  </tr>
</table>

</div>

---

<div align="center">

```
╔══════════════════════════════════════════════════════════════════╗
║                                                                  ║
║          Built with ❤️ using Next.js, Firebase & Gemini          ║
║                                                                  ║
╚══════════════════════════════════════════════════════════════════╝
```

</div>
