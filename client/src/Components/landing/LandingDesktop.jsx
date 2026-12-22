import { Headline, SunGlow, Quests, StartButton, MODULES } from "./parts";

export default function LandingDesktop({ ready }) {
  return (
    <main className="mx-auto max-w-6xl px-10 py-8">
      <p className="text-xl font-bold">Shreeva</p>

      <div className="grid min-h-[70dvh] grid-cols-[1.3fr_1fr] items-center gap-16">
        <header className="relative isolate">
          <SunGlow />
          <Headline ready={ready} className="text-7xl" />
          <p className="mt-6 max-w-md text-lg">
            Money, habits, work, fitness and food in one place, with XP and streaks.
          </p>
          <StartButton className="mt-8" />
        </header>
        <Quests />
      </div>

      <ul className="grid grid-cols-5 gap-6">
        {MODULES.map((m) => (
          <li key={m.name} className="border-t-2 border-[#ff6a3d] pt-4">
            <h2 className="text-xl font-bold text-[#ffc857]">{m.name}</h2>
            <p className="mt-1 text-sm">{m.text}</p>
          </li>
        ))}
      </ul>
    </main>
  );
}
