import Link from "next/link";

export const metadata = { title: "Compound: small daily wins that compound" };

export default function AboutPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-12 leading-relaxed">
      <h1 className="font-serif text-5xl font-semibold tracking-tight">Compound</h1>
      <p className="text-lg text-muted">Small daily wins that compound.</p>
      <p>
        Compound is a personal tracker for goals, study, content, fitness and vocabulary. You talk to Claude about your day, Compound keeps
        the record, and a dashboard shows where you are against your targets.
      </p>
      <p>
        It can connect to Google Health to read the owner&rsquo;s steps, sleep, heart rate, weight and workouts, so fitness feedback
        reflects real data.
      </p>
      <p>
        This is a private, single-user app. <Link href="/privacy" className="text-accent underline">Read the privacy policy</Link>.
      </p>
    </main>
  );
}
