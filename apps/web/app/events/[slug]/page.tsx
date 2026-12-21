"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { participantApi, type EventRow } from "@/lib/api";
import { ParticipantShell } from "@/components/participant-shell";
import { Button } from "@/components/ui/button";
import { getCart, setCart, type CartItem } from "@/lib/participant";

export default function EventDetailPage() {
  const params = useParams<{ slug: string }>();
  const [event, setEvent] = useState<EventRow | null>(null);
  const [selected, setSelected] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    participantApi.events().then(async ({ events }) => {
      const row = events.find((item) => item.slug === params.slug);
      if (!row) throw new Error("Event not found.");
      const detail = await participantApi.eventById(row.id).catch(() => row);
      setEvent(detail);
      setSelected(getCart().some((item) => item.itemType === "EVENT" && item.eventId === detail.id));
    }).catch((caught) => setError(caught.message));
  }, [params.slug]);

  function toggle() {
    if (!event) return;
    const cart = getCart();
    const next = selected
      ? cart.filter((item) => !(item.itemType === "EVENT" && item.eventId === event.id))
      : [...cart, { itemType: "EVENT" as const, eventId: event.id, name: event.name, pricePaise: event.price_paise ?? 0 }];
    setCart(next);
    setSelected(!selected);
  }

  if (error) return <ParticipantShell title="Event unavailable" subtitle="Unable to load this event"><p className="surface rounded-xl p-5 text-sm text-[#b42318]">{error}</p></ParticipantShell>;
  if (!event) return <ParticipantShell title="Loading event" subtitle="Please wait"><p className="surface rounded-xl p-5 text-sm text-[#667085]">Loading...</p></ParticipantShell>;

  const closed = event.archived === 1 || event.registration_status === "CLOSED";
  return (
    <ParticipantShell title={event.name} subtitle={event.category}>
      <article className="surface overflow-hidden rounded-xl">
        <div className="h-36 bg-[#17243f] sm:h-52" />
        <div className="p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row">
            <div><p className="text-sm text-[#667085]">{event.event_date || "Date to be announced"} · {event.venue || "Venue to be announced"}</p><p className="mt-2 text-sm text-[#667085]">{event.start_time || ""}{event.end_time ? ` – ${event.end_time}` : ""}</p></div>
            <strong className="text-xl text-[#101a2f]">₹{((event.price_paise ?? 0) / 100).toLocaleString("en-IN")}</strong>
          </div>
          {event.description && <p className="mt-5 text-sm leading-6 text-[#667085]">{event.description}</p>}
          {event.rules && <section className="mt-5"><h2 className="font-bold text-[#101a2f]">Rules</h2><p className="mt-2 whitespace-pre-line text-sm leading-6 text-[#667085]">{event.rules}</p></section>}
          <div className="mt-5 border-t border-[#edf0f2] pt-5">
            <p className="mb-3 text-sm text-[#667085]">{closed ? "This event is closed." : "Event registration is open."}</p>
            <Button className="w-full" variant={selected ? "outline" : "default"} disabled={closed} onClick={toggle}>{selected ? "Remove from selection" : "Add to selection"}</Button>
          </div>
        </div>
      </article>
    </ParticipantShell>
  );
}
