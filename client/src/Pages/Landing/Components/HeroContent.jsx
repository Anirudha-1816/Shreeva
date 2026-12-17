
export default function HeroContent({ title, subtitle, ctaText }) {
  return (
    <div className="text-right">
      <h1 className="text-4xl md:text-5xl font-bold font-display text-white leading-tight mb-4">
        {title || "MANAGE Everything. MASTER YOUR HABITS."}
      </h1>
      <p className="text-lg text-gray-300 mb-6 max-w-md mx-auto">
        {subtitle || "Level up yourself with a complete personal operating system built around discipline."}
      </p>
      <a
        href="/signup"
        className="inline-block px-8 py-3 bg-white text-black font-semibold rounded-lg hover:bg-gray-100 transition-colors"
      >
        {ctaText || "Get Started check"}
      </a>
    </div>
  );
}