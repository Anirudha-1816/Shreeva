import { useId, useState } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router";

const ease = [0.22, 1, 0.36, 1];

const QUESTS = [
  { id: "water", text: "Drink a glass of water", xp: 10 },
  { id: "spend", text: "Note today's spending", xp: 20 },
  { id: "walk", text: "Walk for 15 minutes", xp: 30 },
];

export const MODULES = [
  { name: "Money", text: "Track spending, income and savings." },
  { name: "Habits", text: "Build good ones and keep your streak." },
  { name: "Work", text: "Plan tasks and finish them." },
  { name: "Fitness", text: "Log workouts and see progress." },
  { name: "Food", text: "Keep a simple record of your meals." },
];

export function Headline({ ready, className }) {
  const title = "Giving up is not in blood";
  return (
    <h1 className={`font-extrabold leading-[1.05] tracking-tight ${className}`}>
      <span className="sr-only">{title}</span>
      <span aria-hidden="true">
        {title.split(" ").map((word, i) => (
          <motion.span
            key={i}
            className="mr-[0.25em] inline-block"
            initial={{ opacity: 0, y: 32 }}
            animate={ready ? { opacity: 1, y: 0 } : undefined}
            transition={{ delay: i * 0.08, duration: 0.6, ease }}
          >
            {word}
          </motion.span>
        ))}
      </span>
    </h1>
  );
}

export function SunGlow() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute -top-24 left-1/2 -z-10 size-[28rem] -translate-x-1/2 rounded-full bg-[radial-gradient(#ffc85766,#ff6a3d33_40%,transparent_70%)]"
    />
  );
}

export function Quests() {
  const questTitleId = useId();
  const [done, setDone] = useState([]);
  const total = QUESTS.reduce((sum, q) => sum + q.xp, 0);
  const xp = QUESTS.reduce((sum, q) => (done.includes(q.id) ? sum + q.xp : sum), 0);

  function toggle(id) {
    setDone(done.includes(id) ? done.filter((x) => x !== id) : [...done, id]);
  }

  return (
    <section aria-labelledby={questTitleId} className="rounded-3xl bg-[#7a2a55]/50 p-5">
      <h2 id={questTitleId} className="text-lg font-bold">Try a demo day</h2>
      <p aria-live="polite" className="mt-1 text-sm">
        {xp === total ? "All done. Level up!" : `${xp} of ${total} XP`}
      </p>
      <div aria-hidden="true" className="mt-2 h-2 overflow-hidden rounded-full bg-[#120b22]">
        <motion.div
          className="h-full origin-left bg-[#ffc857]"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: xp / total }}
          transition={{ duration: 0.5, ease }}
        />
      </div>
      <ul className="mt-4 space-y-2">
        {QUESTS.map((q) => {
          const checked = done.includes(q.id);
          return (
            <li key={q.id}>
              <motion.button
                type="button"
                aria-pressed={checked}
                onClick={() => toggle(q.id)}
                whileTap={{ scale: 0.97 }}
                className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-xl px-4 text-left focus-visible:outline-2 focus-visible:outline-[#ffc857] ${
                  checked ? "bg-[#ffc857] text-[#120b22]" : "bg-[#120b22]"
                }`}
              >
                <span>{checked ? "✓ " : ""}{q.text}</span>
                <span className="text-sm font-bold">+{q.xp} XP</span>
              </motion.button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function StartButton({ className = "" }) {
  const navigate = useNavigate();
  return (
    <motion.button
      type="button"
      onClick={() => navigate("/signup")}
      whileTap={{ scale: 0.97 }}
      className={`min-h-14 rounded-full bg-[#ff6a3d] px-8 text-lg font-bold text-[#120b22] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ffc857] ${className}`}
    >
      Start my journey
    </motion.button>
  );
}
