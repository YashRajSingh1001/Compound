export function Wins({ wins }: { wins: string[] }) {
  return (
    <section className="rounded-[20px] border border-line bg-card p-5">
      <span className="label">Your wins this week</span>
      {wins.length === 0 ? (
        <p className="mt-2 text-lg font-bold">Nothing logged yet this week. The first one is the hardest, and it can be small.</p>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          {wins.map((w) => (
            <span key={w} className="rounded-full bg-good-soft px-3.5 py-1.5 text-sm font-bold text-good">
              {w}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
