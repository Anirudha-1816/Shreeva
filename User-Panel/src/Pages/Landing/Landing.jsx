import { useRef } from "react";
import { motion, MotionConfig, useScroll, useTransform, useReducedMotion } from "framer-motion";
import Navbar from "./Components/Navbar";
import HeroContent from "./components/HeroContent";
import QuoteContent from './Components/QuoteContent'
import useApi from "./api/landingPageApi";
import { getHero, getQuote } from './Utils/mockData';

// A diagonal "slash" that sweeps up the screen and reveals page 2.
// Both strings have the same shape so Framer can animate between them.
const SLASH_START = "polygon(0% 130%, 100% 100%, 100% 100%, 0% 100%)";
const SLASH_END = "polygon(0% -30%, 100% -60%, 100% 100%, 0% 100%)";

export default function Landing() {
  const hero = useApi(getHero);
  const quote = useApi(getQuote);

  const ref = useRef(null);
  const reduce = useReducedMotion();

  // progress goes 0 -> 1 while the tall wrapper scrolls past
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ["start start", "end end"] });

  // start/end of the slash. With reduced motion it just switches at the halfway point.
  const a = reduce ? 0.49 : 0.2;
  const b = reduce ? 0.5 : 0.7;

  // page 1
  const img1Scale = useTransform(p, [0, b], [1, reduce ? 1 : 1.35]);
  const img1Y = useTransform(p, [0, 1], ["0%", reduce ? "0%" : "15%"]); // parallax
  const text1Opacity = useTransform(p, [0, a], [1, 0]);
  const text1Y = useTransform(p, [0, a], [0, reduce ? 0 : -80]);
  const cueOpacity = useTransform(p, [0, 0.08], [1, 0]);

  // page 2
  const clip = useTransform(p, [a, b], [SLASH_START, SLASH_END]);
  const img2Scale = useTransform(p, [a, 1], [reduce ? 1 : 1.25, 1]);
  const text2Opacity = useTransform(p, [b - 0.1, b + 0.1], [0, 1]);
  const text2Y = useTransform(p, [b - 0.1, 1], [reduce ? 0 : 60, 0]);

  return (
    <MotionConfig reducedMotion="user">
      <Navbar />

      {/* tall wrapper = scroll distance. The sticky child stays on screen while we scroll. */}
      <main ref={ref} className="relative h-[300vh] bg-black text-white">
        <div className="sticky top-0 h-screen overflow-hidden">
          {/* ---------- PAGE 1 ---------- */}
          <section aria-label="Hero" className="absolute inset-0">
            <motion.img
              src="/hero.jpg"
              alt=""
              style={{ scale: img1Scale, y: img1Y }}
              className="absolute inset-0 h-full w-full object-cover object-[25%_center] md:object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/50 md:bg-gradient-to-l md:from-black/70 md:via-black/10 md:to-transparent" />

            <motion.div
              style={{ opacity: text1Opacity, y: text1Y }}
              className="relative flex h-full items-end px-5 pb-28 sm:px-8 md:items-center md:pb-0"
            >
              <div className="mx-auto w-full max-w-7xl">
                <div className="md:ml-auto md:w-1/2 md:text-right">
                  <HeroContent {...hero} />
                </div>
              </div>
            </motion.div>

            <motion.a
              href="#"
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({ top: window.innerHeight * 1.2, behavior: "smooth" });
              }}
              style={{ opacity: cueOpacity }}
              className="absolute bottom-6 right-5 flex flex-col items-center gap-2 text-sm text-white/80 sm:right-8"
            >
              {hero.data?.scrollLabel ?? "Scroll down"}
              <motion.span
                aria-hidden="true"
                className="block h-10 w-px bg-white"
                animate={{ scaleY: [0.3, 1, 0.3] }}
                transition={{ duration: 1.6, repeat: Infinity }}
              />
            </motion.a>
          </section>

          {/* ---------- PAGE 2 (revealed by the slash) ---------- */}
          <motion.section aria-label="Motivation" style={{ clipPath: clip }} className="absolute inset-0 bg-neutral-200">
            <motion.img
              src="/hero2.jpg"
              alt=""
              style={{ scale: img2Scale }}
              className="absolute inset-0 h-full w-full object-cover"
            />
            <motion.div
              style={{ opacity: text2Opacity, y: text2Y }}
              className="relative mx-auto h-full max-w-7xl px-5 pb-10 pt-24 text-black sm:px-8"
            >
              <QuoteContent {...quote} />
            </motion.div>
          </motion.section>
        </div>
      </main>
    </MotionConfig>
  );
}
