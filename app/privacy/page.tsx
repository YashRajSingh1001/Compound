export const metadata = { title: "Loop privacy policy" };

export default function PrivacyPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-12 leading-relaxed">
      <h1 className="font-bold text-4xl tracking-tight">Privacy policy</h1>
      <p className="text-muted">Loop is a personal, single-user tracker. This page says what it does with data.</p>
      <h2 className="text-xl font-semibold">What it reads</h2>
      <p>
        With the owner&rsquo;s consent, Loop reads the owner&rsquo;s own Google Health data: steps, distance, calories, heart rate, sleep,
        weight and workouts. It also stores what the owner logs by hand or through Claude: goals, study, content, fitness, vocabulary and
        notes. With separate consent, Loop can also add the owner&rsquo;s daily journal entries to one Google Doc chosen by the owner. It
        only writes to that document and does not read any other Google Docs or Drive files.
      </p>
      <h2 className="text-xl font-semibold">How it is used</h2>
      <p>
        The data is shown only to the owner, on the owner&rsquo;s own dashboard and in the owner&rsquo;s own Claude chats, to track progress
        and give feedback. It is not used for advertising, not sold, and not shared with anyone else.
      </p>
      <h2 className="text-xl font-semibold">Where it is stored</h2>
      <p>
        In a private database (Supabase) that only the owner can open, served through Vercel. Sign-in tokens for Google Health are kept in
        that database and can be revoked at any time at myaccount.google.com/permissions.
      </p>
      <h2 className="text-xl font-semibold">Google API data</h2>
      <p>
        Loop&rsquo;s use and transfer of information received from Google APIs adheres to the Google API Services User Data Policy,
        including the Limited Use requirements.
      </p>
      <h2 className="text-xl font-semibold">Deleting data</h2>
      <p>The owner can delete any record, revoke Google access, or delete the whole database at any time.</p>
    </main>
  );
}
