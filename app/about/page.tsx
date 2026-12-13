import Link from "next/link";

export const metadata = { title: "Loop: do it, log it, loop it" };

export default function AboutPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-12 leading-relaxed">
      <h1 className="font-bold text-5xl tracking-tight">Loop</h1>
      <p className="text-lg text-muted">Do it. Log it. Loop it.</p>
      <p>
        Loop is a personal tracker for goals, study, content, fitness and vocabulary. You talk to Claude about your day, Loop keeps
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
