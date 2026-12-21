"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { participantApi, type RegistrationSettings } from "@/lib/api";
import { ParticipantShell } from "@/components/participant-shell";
import { Button } from "@/components/ui/button";

export default function HomePage() {
  const [settings, setSettings] = useState<RegistrationSettings | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    participantApi.settings().then(setSettings).catch((caught) => setError(caught.message));
  }, []);

  const closed = settings && (
    !settings.registrationEnabled ||
    settings.emergencyClosed ||
    settings.maintenanceMode ||
    (settings.opensAt && Date.now() < Date.parse(settings.opensAt)) ||
    (settings.closesAt && Date.now() > Date.parse(settings.closesAt))
  );

  return (
    <ParticipantShell title="Cryptera 2K26" subtitle="Participant registration and event store">
      {error && <div className="mb-4 rounded-md border border-[#efcaca] bg-[#fffafa] px-4 py-3 text-sm text-[#b42318]">{error}</div>}
      <section className="overflow-hidden rounded-2xl bg-[#101a2f] text-white">
        <div className="p-6 sm:p-8">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#d7bd86]">Technical & cultural festival</p>
          <h2 className="mt-3 max-w-xl text-3xl font-bold sm:text-4xl">Choose your events. Build your registration.</h2>
          <p className="mt-3 max-w-xl text-sm leading-6 text-[#dce2ea]">
            Explore the live catalogue, register your details, and submit payment for manual verification.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Button asChild className="h-11 bg-white text-[#101a2f] hover:bg-[#f3f5f7]"><Link href="/events">Browse events</Link></Button>
            <Button asChild variant="outline" className="h-11 border-[#64708a] text-white"><Link href="/packages">Browse packages</Link></Button>
          </div>
        </div>
      </section>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <section className="surface rounded-xl p-5">
          <p className="text-xs font-bold uppercase tracking-wide text-[#667085]">Registration</p>
          {settings ? (
            <>
              <p className={`mt-2 font-bold ${closed ? "text-[#b42318]" : "text-[#27743d]"}`}>{closed ? "Currently closed" : "Registration open"}</p>
              {closed && settings.closedMessage && <p className="mt-2 text-sm text-[#667085]">{settings.closedMessage}</p>}
              {settings.closesAt && <p className="mt-2 text-sm text-[#667085]">Deadline: {new Date(settings.closesAt).toLocaleString("en-IN")}</p>}
              <Button asChild className="mt-4 w-full" disabled={Boolean(closed)}><Link href="/register">Register now</Link></Button>
            </>
          ) : <p className="mt-2 text-sm text-[#667085]">Loading registration status...</p>}
        </section>
        <section className="surface rounded-xl p-5">
          <p className="text-xs font-bold uppercase tracking-wide text-[#667085]">Participant access</p>
          <p className="mt-2 text-sm text-[#667085]">Open your registration using your registered email and a verification code.</p>
          <Button asChild variant="outline" className="mt-4 w-full"><Link href="/my-registration">My registration</Link></Button>
        </section>
      </div>
    </ParticipantShell>
  );
}
