import { Suspense } from "react";
import { redirect } from "next/navigation";
import { checkAuthorize, readParams } from "@/lib/oauth/authorize";
import { createClient } from "@/lib/supabase/server";
import { approve, deny } from "./actions";

export default function AuthorizePage({ searchParams }: PageProps<"/oauth/authorize">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-4 py-10">
      <Suspense fallback={<p className="text-muted">Checking the sign-in request…</p>}>
        <Consent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

function Problem({ message }: { message: string }) {
  return (
    <div className="flex flex-col gap-3">
      <span className="label">Connect</span>
      <h1 className="font-serif font-semibold text-4xl tracking-tight">Can&rsquo;t connect</h1>
      <p className="text-muted">{message}</p>
    </div>
  );
}

async function Consent({ searchParams }: { searchParams: PageProps<"/oauth/authorize">["searchParams"] }) {
  const params = readParams(await searchParams);
  const check = checkAuthorize(params);
  if (!check.ok && check.fatal) return <Problem message={check.message} />;
  if (!check.ok) redirect(check.redirect);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    const query = new URLSearchParams(Object.entries(params).filter(([, value]) => value));
    redirect(`/login?next=${encodeURIComponent(`/oauth/authorize?${query}`)}`);
  }
  if (user.id !== process.env.COMPOUND_USER_ID) return <Problem message="This Compound belongs to a different account." />;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <span className="label">Connect</span>
        <h1 className="font-serif font-semibold text-4xl leading-tight tracking-tight">Let {check.client.name} use Compound?</h1>
      </div>
      <p>
        It will be able to read your targets, days and progress, and log days, tasks, journal entries, ideas and watchlist items
        for you.
      </p>
      <p className="text-sm text-muted">
        After you allow it, you&rsquo;ll go back to <span className="font-semibold text-foreground">{check.host}</span>. Signed in as{" "}
        {user.email}.
      </p>
      <form className="flex gap-3">
        {Object.entries(params).map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
        <button formAction={deny} className="min-h-12 flex-1 rounded-full bg-chip font-medium active:scale-[0.98]">
          Cancel
        </button>
        <button formAction={approve} className="min-h-12 flex-[2] rounded-full bg-accent font-semibold text-on-accent active:scale-[0.98]">
          Allow
        </button>
      </form>
    </div>
  );
}
