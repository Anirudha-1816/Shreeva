// Swap <a> for <Link> from react-router-dom if you use it.
export default function Navbar() {
  return (
    <header className="fixed inset-x-0 top-0 z-50">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
        <a href="/dashboard" className="font-['Anton'] text-xl tracking-wide text-white transition-colors hover:text-neutral-300">
          Dashboard
        </a>
        <div className="flex items-center gap-3 text-sm">
          <a href="/signup" className="px-3 py-2 text-white/80 transition-colors hover:text-white">
            Signup
          </a>
          <a href="/login" className="rounded-full bg-white px-5 py-2 font-semibold text-black transition hover:bg-neutral-300">
            Login
          </a>
        </div>
      </nav>
    </header>
  );
}
