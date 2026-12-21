import Link from "next/link";

export function ParticipantShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-screen bg-[#f7f4ec] px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-3xl">
        <header className="mb-6 flex items-center justify-between">
          <Link href="/events" className="grid h-10 w-10 place-items-center rounded-full border border-[#c3a267] bg-white text-sm font-bold text-[#9a814f]">
            C
          </Link>
          <nav className="flex gap-4 text-sm font-semibold text-[#667085]">
            <Link href="/events" className="hover:text-[#101a2f]">Events</Link>
            <Link href="/my-registration" className="hover:text-[#101a2f]">My registration</Link>
          </nav>
        </header>
        <div className="mb-5">
          <h1 className="text-2xl font-bold text-[#101a2f]">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-[#667085]">{subtitle}</p>}
        </div>
        {children}
      </div>
    </main>
  );
}
