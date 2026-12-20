import { GAMES } from '../data/games';

export function GuideView() {
  return (
    <div className="max-w-[920px] mx-auto px-5 sm:px-8 py-12 animate-soft-pop">
      <div className="pb-8 border-b border-[#E2E5EA]">
        <h1 className="font-display font-bold text-3xl sm:text-4xl tracking-tight text-[#14181F]">
          Training guide
        </h1>
        <p className="text-[#5A6472] text-[15px] leading-relaxed mt-3 max-w-2xl">
          Five short, focused exercises built on established cognitive tasks. A single
          five-minute daily session rotates across memory, attention, logic, and speed.
        </p>
      </div>

      {/* Exercise Directory */}
      <section className="mt-10 divide-y divide-[#E2E5EA]">
        {GAMES.map((game, i) => (
          <article key={game.id} className="py-7 grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-4">
              <div className="font-mono text-xs text-[#2B50EC] tabular-nums">0{i + 1}.</div>
              <h2 className="font-display font-semibold text-xl text-[#14181F] mt-1">
                {game.title}
              </h2>
              <div className="text-xs text-[#5A6472] mt-1">
                {game.skillLabel} · {game.durationLabel}
              </div>
            </div>
            <div className="md:col-span-8 space-y-2.5 text-sm leading-relaxed text-[#5A6472]">
              <p className="text-[#14181F]">{game.cognitiveBenefit}</p>
              <p>{game.longDesc}</p>
              <div className="text-xs text-[#5A6472] pt-1">
                Controls: <span className="font-mono text-[#14181F]">{game.controlsHint}</span>
              </div>
            </div>
          </article>
        ))}
      </section>

      {/* Practical Habits */}
      <section className="mt-10 bg-white border border-[#E2E5EA] rounded-2xl p-7">
        <h2 className="font-display font-semibold text-xl text-[#14181F] mb-4">
          Getting the most from daily practice
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-sm text-[#5A6472] leading-relaxed">
          <div>
            <div className="font-medium text-[#14181F] mb-1">Keep it brief</div>
            Short 5–10 minute sessions beat marathon rounds because focused attention declines
            when fatigued.
          </div>
          <div>
            <div className="font-medium text-[#14181F] mb-1">Chase accuracy first</div>
            Build clean habits before pushing speed. Once your accuracy clears 85%, step up to
            the next difficulty.
          </div>
          <div>
            <div className="font-medium text-[#14181F] mb-1">Stay consistent</div>
            Regular sleep, movement, and brief daily mental challenges work together far better
            than any single drill.
          </div>
        </div>
      </section>
    </div>
  );
}
