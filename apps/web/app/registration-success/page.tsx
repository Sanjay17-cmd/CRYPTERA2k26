"use client";

import { useEffect, useState } from "react";
import { ParticipantShell } from "@/components/participant-shell";
import { Button } from "@/components/ui/button";
import { getStoredParticipant, type StoredParticipant } from "@/lib/participant";

export default function RegistrationSuccessPage() {
  const [participant, setParticipant] = useState<StoredParticipant | null>(null);
  const [payment, setPayment] = useState<{ status?: string; transactionReferenceNormalized?: string } | null>(null);

  useEffect(() => {
    setParticipant(getStoredParticipant());
    try { setPayment(JSON.parse(localStorage.getItem("cryptera-payment") || "null")); } catch {}
  }, []);

  return (
    <ParticipantShell title="Payment submitted" subtitle="Your submission is awaiting manual review">
      <div className="surface rounded-xl p-6 text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[#eff8f1] text-xl font-bold text-[#27743d]">✓</div>
        <h2 className="mt-4 text-xl font-bold text-[#101a2f]">Thank you</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-[#667085]">The payment team will verify the transaction manually. Registration is activated only after confirmation.</p>
        {participant && <div className="mt-5 rounded-lg bg-[#f8f9fb] px-4 py-3"><p className="text-xs text-[#667085]">Cryptera ID</p><p className="mt-1 font-bold text-[#101a2f]">{participant.crypteraId}</p></div>}
        {payment?.status && <p className="mt-3 text-xs font-semibold text-[#667085]">Status: {payment.status}</p>}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Button asChild><a href="/my-registration">View my registration</a></Button>
          <Button asChild variant="outline"><a href="/events">Browse events</a></Button>
        </div>
      </div>
    </ParticipantShell>
  );
}
