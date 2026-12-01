// All landing text comes from here. Set VITE_API_URL in .env to use your real backend.
// Until then, the mock data below is returned after a short fake delay.
const BASE = import.meta.env.VITE_API_URL; // e.g. http://localhost:5000/api

const mock = {
  hero: {
    title: "Forge Your Strength",
    subtitle: "Every day you show up is another swing of the sword. Track it, repeat it, become it.",
    ctaLabel: "Start Your Journey",
    ctaHref: "/signup",
    scrollLabel: "Scroll down",
  },
  quote: {
    quote: "Discipline is the blade that never dulls.",
    support: "No one is coming to carry you. Wake up, show up, and finish what you start.",
    sideTitle: "Grind",
    sideText: "Do whatever it takes. Then do it again tomorrow.",
  },
};

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(path, fallback) {
  if (BASE) {
    const res = await fetch(`${BASE}${path}`);
    if (!res.ok) throw new Error("Request failed");
    return res.json();
  }
  await wait(1000);
  return fallback;
}

export const getHero = () => get("/landing/hero", mock.hero);
export const getQuote = () => get("/landing/quote", mock.quote);