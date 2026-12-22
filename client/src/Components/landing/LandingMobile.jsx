import { Headline, SunGlow, Quests, StartButton, MODULES } from "./parts";

export default function LandingMobile({ ready }) {
  return (
    <main className="mx-auto max-w-xl pl-[max(1.25rem,env(safe-area-inset-left))] pr-[max(1.25rem,env(safe-area-inset-right))] pt-[env(safe-area-inset-top)]">
      <header className="relative isolate py-14 text-center">
        <SunGlow />
        <p className="mb-6 font-bold">Shreeva</p>
        <Headline ready={ready} className="text-5xl" />
        <p className="mt-4">Money, habits, work, fitness and food in one place, with XP and streaks.</p>
      </header>

      <Quests />

      <ul className="my-10 divide-y divide-[#fff7ee]/15">
        {MODULES.map((m) => (
          <li key={m.name} className="py-4">
            <h2 className="text-xl font-bold text-[#ffc857]">{m.name}</h2>
            <p>{m.text}</p>
          </li>
        ))}
      </ul>

      <div className="sticky bottom-0 bg-gradient-to-t from-[#120b22] via-[#120b22] pt-6 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <StartButton className="w-full" />
      </div>
    </main>
  );
}
