import { PAGE_TITLE } from '@/components/game/parts';

export default function PrivacyPolicy() {
  return (
    <main className="mx-auto w-full max-w-2xl space-y-8 px-5 pb-16 pt-4 text-lg leading-relaxed text-white/70 lg:pt-16">
      <h1 className={`${PAGE_TITLE} text-white`}>Privacy policy</h1>
      <section className="space-y-2">
        <h2 className="text-xl font-medium tracking-tight text-white">Information Collection</h2>
        <p>QuizWhiz may collect and store basic user information, including your Google account email and display name for leaderboard tracking, authentication, and secure session management. We do not sell your personal data.</p>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-medium tracking-tight text-white">Data Usage</h2>
        <p>Your email address is only used to establish access rights for quiz creation and administration. We use an automated AI model (Google Gemini) to generate quizzes; the prompts you provide are sent to this model securely.</p>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-medium tracking-tight text-white">Cookies & Tracking</h2>
        <p>We use standard session cookies and local storage tokens via Firebase Auth to keep you securely signed in during gameplay. No third-party ad-tracking cookies are active.</p>
      </section>
      <p className="text-base text-white/60">Last updated March 2026</p>
    </main>
  );
}
