import Skeleton from "./Skeleton";

// Text block for page 2: quote on the left, side text on the right.
export default function QuoteContent({ data, loading, error }) {
  if (loading) {
    return (
      <div aria-busy="true" className="flex h-full flex-col justify-between">
        <div className="space-y-3">
          <Skeleton className="h-10 w-72 bg-black/20 sm:h-14 sm:w-[28rem]" />
          <Skeleton className="h-4 w-60 bg-black/20 sm:w-80" />
        </div>
        <Skeleton className="h-10 w-40 self-end bg-black/20" />
      </div>
    );
  }

  if (error || !data) return <p className="text-black/70">Could not load content.</p>;

  return (
    <div className="flex h-full flex-col justify-between gap-10 md:flex-row md:items-start md:justify-between">
      <div className="max-w-xl">
        <h2 className="font-['Anton'] text-4xl leading-tight tracking-wide sm:text-6xl">{data.quote}</h2>
        <p className="mt-4 max-w-md text-base text-neutral-700 sm:text-lg">{data.support}</p>
      </div>
      <div className="group self-end text-right md:self-auto md:pt-24">
        <p className="font-['Anton'] text-3xl tracking-wide transition-transform duration-300 group-hover:-translate-y-1 sm:text-5xl">
          {data.sideTitle}
        </p>
        <p className="ml-auto mt-2 max-w-[16rem] text-neutral-700 transition-colors group-hover:text-black">{data.sideText}</p>
      </div>
    </div>
  );
}
