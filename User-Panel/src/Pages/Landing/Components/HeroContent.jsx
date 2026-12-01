import { motion } from "framer-motion";
import Skeleton from "./Skeleton";

// Text block for page 1. Shows a skeleton while the API is loading.
export default function HeroContent({ data, loading, error }) {
  if (loading) {
    return (
      <div aria-busy="true" className="flex flex-col gap-4 md:items-end">
        <Skeleton className="h-14 w-72 sm:h-20 sm:w-96" />
        <Skeleton className="h-4 w-64 sm:w-80" />
        <Skeleton className="h-4 w-48" />
        <Skeleton className="mt-2 h-12 w-44 rounded-full" />
      </div>
    );
  }

  if (error || !data) return <p className="text-white/70">Could not load content. Please refresh.</p>;

  return (
    <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }}>
      <h1 className="font-['Anton'] text-5xl leading-none tracking-wide sm:text-7xl lg:text-8xl">{data.title}</h1>
      <p className="mt-5 max-w-md text-base text-neutral-300 sm:text-lg md:ml-auto">{data.subtitle}</p>
      <a
        href={data.ctaHref}
        className="group mt-8 inline-flex items-center gap-2 rounded-full border border-white/40 px-7 py-3.5 font-semibold transition hover:bg-white hover:text-black"
      >
        {data.ctaLabel}
        <span className="transition-transform group-hover:translate-x-1">&rarr;</span>
      </a>
    </motion.div>
  );
}
