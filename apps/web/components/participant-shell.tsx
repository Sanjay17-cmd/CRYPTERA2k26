import Link from "next/link";
import { ShoppingCart } from "lucide-react";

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
    <main className="min-h-screen bg-[#f7f4ec] px-4 py-5 sm:px-6 sm:py-8">
      <div className="mx-auto max-w-4xl">
        <div className="mb-3 flex justify-end">
          <span className="rounded-full border border-[#d0b36f] bg-[#fff9e8] px-3 py-1 text-[11px] font-bold tracking-wide text-[#725d32]">
            LOCAL TEST MODE
          </span>
        </div>
        <header className="mb-6 flex items-center justify-between rounded-xl border border-[#e6e1d4] bg-white px-3 py-2.5 shadow-sm">
          <Link href="/" className="grid h-10 w-10 place-items-center rounded-full border border-[#c3a267] bg-[#101a2f] text-sm font-bold text-white">
            C
          </Link>
          <nav className="flex items-center gap-3 text-sm font-semibold text-[#667085] sm:gap-5">
            <Link href="/events" className="hover:text-[#101a2f]">Events</Link>
            <Link href="/packages" className="hover:text-[#101a2f]">Packages</Link>
            <Link href="/my-registration" className="hidden hover:text-[#101a2f] sm:inline">My registration</Link>
            <Link href="/cart" aria-label="Cart" className="grid h-9 w-9 place-items-center rounded-md border border-[#e4e7ec] text-[#101a2f]">
              <ShoppingCart size={18} />
            </Link>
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
