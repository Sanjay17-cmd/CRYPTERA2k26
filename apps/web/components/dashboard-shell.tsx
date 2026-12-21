"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ReactNode, useState } from "react";
import {
  Activity,
  CalendarDays,
  ChevronRight,
  CircleDollarSign,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Settings,
  ShieldCheck,
  UserRound,
  Users,
  X,
  QrCode,
  ClipboardList,
  SlidersHorizontal,
  LockKeyhole,
  History,
  BadgeIndianRupee,
} from "lucide-react";
import { cn } from "@/lib/utils";

type ShellProps = {
  variant: "admin" | "su";
  title: string;
  children: ReactNode;
};

const adminItems = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/participants", label: "Participants", icon: Users },
  { href: "/admin/events", label: "Events", icon: CalendarDays },
  { href: "/admin/packages", label: "Packages", icon: Package },
  { href: "/admin/qr", label: "QR management", icon: QrCode },
  { href: "/admin/payments", label: "Payments", icon: BadgeIndianRupee },
  { href: "/admin/activity", label: "Activity", icon: Activity },
  { href: "/admin/profile", label: "Profile", icon: UserRound },
];

const suItems = [
  { href: "/su", label: "Overview", icon: LayoutDashboard },
  { href: "/su/staff", label: "Staff", icon: Users },
  { href: "/su/settings", label: "Settings", icon: Settings },
  { href: "/su/registration", label: "Registration", icon: ClipboardList },
  { href: "/su/form-builder", label: "Form builder", icon: SlidersHorizontal },
  { href: "/su/qr-accounts", label: "QR accounts", icon: QrCode },
  { href: "/su/security", label: "Security", icon: LockKeyhole },
  { href: "/su/audit", label: "Audit history", icon: History },
];

export function DashboardShell({ variant, title, children }: ShellProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const items = variant === "admin" ? adminItems : suItems;

  return (
    <div className="min-h-screen bg-[#f3f5f7]">
      <aside className={cn(
        "fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-[#101a2f] text-white transition-transform lg:translate-x-0",
        open ? "translate-x-0" : "-translate-x-full",
      )}>
        <div className="flex h-20 items-center justify-between border-b border-white/10 px-5">
          <Link href={`/${variant}`} className="flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-full border border-[#c3a267]/70 text-sm font-bold text-[#c3a267]">C</div>
            <div>
              <div className="text-sm font-bold tracking-[0.12em]">CRYPTERA</div>
              <div className="mt-0.5 text-[10px] uppercase tracking-[0.22em] text-[#aab4c5]">{title}</div>
            </div>
          </Link>
          <button className="lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu"><X size={18} /></button>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
          {items.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link key={item.href} href={item.href} onClick={() => setOpen(false)} className={cn(
                "flex h-10 items-center gap-3 rounded-md px-3 text-sm transition",
                active ? "bg-white/10 text-white" : "text-[#b8c1d1] hover:bg-white/5 hover:text-white",
              )}>
                <Icon size={17} className={active ? "text-[#c3a267]" : ""} />
                <span>{item.label}</span>
                {active && <ChevronRight size={14} className="ml-auto text-[#c3a267]" />}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-white/10 p-3">
          <button className="flex h-10 w-full items-center gap-3 rounded-md px-3 text-sm text-[#b8c1d1] hover:bg-white/5 hover:text-white">
            <LogOut size={17} /><span>Sign out</span>
          </button>
        </div>
      </aside>
      {open && <button className="fixed inset-0 z-30 bg-black/30 lg:hidden" onClick={() => setOpen(false)} aria-label="Close navigation" />}
      <main className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-[#e6e9ed] bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button className="grid h-9 w-9 place-items-center rounded-md border border-[#e0e4e8] lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={18} /></button>
            <div>
              <div className="text-sm font-bold text-[#101a2f]">{title}</div>
              <div className="text-xs text-[#8a94a6]">Cryptera 2K26</div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <div className="text-xs font-bold text-[#344054]">{variant === "admin" ? "Arjun Menon" : "System Superuser"}</div>
              <div className="text-[11px] text-[#98a2b3]">{variant === "admin" ? "Administrator" : "Superuser"}</div>
            </div>
            <div className="grid h-9 w-9 place-items-center rounded-full bg-[#eef1f4] text-xs font-bold text-[#101a2f]">{variant === "admin" ? "AM" : "SU"}</div>
          </div>
        </header>
        <div className="mx-auto max-w-[1500px] p-4 sm:p-6 lg:p-8">{children}</div>
      </main>
    </div>
  );
}
