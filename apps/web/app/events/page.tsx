"use client";

import { useEffect, useMemo, useState } from "react";
import { ParticipantShell } from "@/components/participant-shell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { getCart, setCart, type CartItem } from "@/lib/participant";

type EventRow = {
  id: string;
  name: string;
  categoryName?: string;
  category?: string;
  description?: string;
  venue?: string;
  eventDate?: string;
  registrationStatus?: "OPEN" | "CLOSED";
  archived?: boolean;
  pricePaise?: number;
  price_paise?: number;
  capacity?: number;
  capacityLimit?: number | null;
  availableSeats?: number | null;
};
type PackageRow = { id: string; name: string; description?: string; pricePaise?: number; price_paise?: number; eventIds?: string[] };

export default function EventsPage() {
  const [events, setEvents] = useState<EventRow[]>([]);
  const [packages, setPackages] = useState<PackageRow[]>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("ALL");
  const [cart, updateCart] = useState<CartItem[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    updateCart(getCart());
    Promise.all([
      fetch("/api/public/events").then((r) => r.ok ? r.json() : null).catch(() => null),
      fetch("/api/public/packages").then((r) => r.ok ? r.json() : null).catch(() => null),
    ]).then(([eventBody, packageBody]) => {
      const eventData = eventBody?.data ?? eventBody;
      const packageData = packageBody?.data ?? packageBody;
      setEvents(eventData?.events ?? (Array.isArray(eventData) ? eventData : []));
      setPackages(packageData?.packages ?? (Array.isArray(packageData) ? packageData : []));
      if (!eventBody && !packageBody) setError("The event catalogue is currently unavailable.");
    });
  }, []);

  const categories = useMemo(() => ["ALL", ...Array.from(new Set(events.map((event) => event.categoryName || event.category || "Other")))], [events]);
  const filtered = events.filter((event) => {
    const matchesCategory = category === "ALL" || (event.categoryName || event.category || "Other") === category;
    const text = `${event.name} ${event.description || ""}`.toLowerCase();
    return matchesCategory && text.includes(search.toLowerCase());
  });

  function containsSelectedEvent(eventId: string) {
    return cart.some((item) => item.itemType === "PACKAGE" && packages.find((pkg) => pkg.id === item.packageId)?.eventIds?.includes(eventId));
  }

  function toggleEvent(event: EventRow) {
    const existing = cart.find((item) => item.itemType === "EVENT" && item.eventId === event.id);
    if (existing) {
      const next = cart.filter((item) => item !== existing);
      updateCart(next);
      setCart(next);
      return;
    }
    if (containsSelectedEvent(event.id)) {
      setError("This event is already included in a selected package.");
      return;
    }
    const next = [...cart, { itemType: "EVENT" as const, eventId: event.id, name: event.name, pricePaise: event.pricePaise ?? event.price_paise ?? 0 }];
    updateCart(next);
    setCart(next);
  }

  function togglePackage(pkg: PackageRow) {
    const existing = cart.find((item) => item.itemType === "PACKAGE" && item.packageId === pkg.id);
    if (existing) {
      const next = cart.filter((item) => item !== existing);
      updateCart(next);
      setCart(next);
      return;
    }
    const duplicate = cart.find((item) => item.itemType === "EVENT" && pkg.eventIds?.includes(item.eventId));
    if (duplicate) {
      setError(`Remove the individual event "${duplicate.name}" before selecting this package.`);
      return;
    }
    const next = [...cart, { itemType: "PACKAGE" as const, packageId: pkg.id, name: pkg.name, pricePaise: pkg.pricePaise ?? pkg.price_paise ?? 0 }];
    updateCart(next);
    setCart(next);
  }

  function money(paise: number) {
    return `₹${(paise / 100).toLocaleString("en-IN")}`;
  }

  return (
    <ParticipantShell title="Events & packages" subtitle={`${cart.length} item${cart.length === 1 ? "" : "s"} selected`}>
      {error && <div className="mb-5 rounded-md border border-[#efcaca] bg-[#fffafa] px-4 py-3 text-sm text-[#b42318]">{error}</div>}
      <div className="mb-5 grid gap-3 sm:grid-cols-[1fr_180px]">
        <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search events" />
        <select value={category} onChange={(event) => setCategory(event.target.value)} className="h-10 rounded-md border border-[#dfe3e8] bg-white px-3 text-sm">
          {categories.map((value) => <option key={value} value={value}>{value}</option>)}
        </select>
      </div>
      {packages.length > 0 && <section className="mb-6">
        <h2 className="mb-3 text-sm font-bold text-[#101a2f]">Packages</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {packages.map((pkg) => {
            const selected = cart.some((item) => item.itemType === "PACKAGE" && item.packageId === pkg.id);
            return <article key={pkg.id} className="surface rounded-xl p-4">
              <div className="flex items-start justify-between gap-3"><div><h3 className="font-bold text-[#101a2f]">{pkg.name}</h3>{pkg.description && <p className="mt-1 text-sm text-[#667085]">{pkg.description}</p>}</div><Badge>{money(pkg.pricePaise ?? pkg.price_paise ?? 0)}</Badge></div>
              <Button type="button" variant={selected ? "outline" : "default"} className="mt-4 w-full" onClick={() => togglePackage(pkg)}>{selected ? "Remove" : "Select package"}</Button>
            </article>;
          })}
        </div>
      </section>}
      <section>
        <h2 className="mb-3 text-sm font-bold text-[#101a2f]">Individual events</h2>
        {filtered.length === 0 ? <div className="surface rounded-xl p-8 text-center text-sm text-[#667085]">No events are available for the current selection.</div> : <div className="grid gap-3">
          {filtered.map((event) => {
            const selected = cart.some((item) => item.itemType === "EVENT" && item.eventId === event.id);
            const unavailable = event.archived || event.registrationStatus === "CLOSED";
            return <article key={event.id} className="surface rounded-xl p-4">
              <div className="flex items-start justify-between gap-3">
                <div><div className="mb-1 flex flex-wrap gap-2"><Badge className="bg-[#f2f4f7]">{event.categoryName || event.category || "Event"}</Badge>{unavailable && <Badge className="border-[#efcaca] bg-white text-[#b42318]">Closed</Badge>}</div><h3 className="font-bold text-[#101a2f]">{event.name}</h3>{event.description && <p className="mt-1 text-sm text-[#667085]">{event.description}</p>}
                  <p className="mt-2 text-xs text-[#667085]">{event.eventDate || "Date to be announced"} · {event.venue || "Venue to be announced"}{event.availableSeats != null ? ` · ${event.availableSeats} seats available` : ""}</p>
                </div>
                <div className="text-right"><p className="font-bold text-[#101a2f]">{money(event.pricePaise ?? event.price_paise ?? 0)}</p><Button type="button" variant={selected ? "outline" : "default"} size="sm" className="mt-3" disabled={unavailable} onClick={() => toggleEvent(event)}>{selected ? "Remove" : "Select"}</Button></div>
              </div>
            </article>;
          })}
        </div>}
      </section>
      {cart.length > 0 && <a href="/checkout" className="fixed bottom-4 left-4 right-4 mx-auto block max-w-md rounded-md bg-[#101a2f] px-4 py-3 text-center text-sm font-bold text-white shadow-lg">Continue to checkout · {cart.length} item{cart.length === 1 ? "" : "s"}</a>}
    </ParticipantShell>
  );
}
