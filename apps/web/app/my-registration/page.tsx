"use client";

import { FormEvent, useEffect, useState } from "react";
import { ParticipantShell } from "@/components/participant-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getStoredParticipant, setStoredParticipant, setAccessToken, getAccessToken, type StoredParticipant } from "@/lib/participant";
import { participantApi } from "@/lib/api";

export default function MyRegistrationPage() {
  const [participant, setParticipant] = useState<StoredParticipant | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [verificationId, setVerificationId] = useState("");
  const [email, setEmail] = useState("");

  useEffect(() => {
    setParticipant(getStoredParticipant());
    if (getAccessToken()) {
      participantApi.participantMe().then((row) => {
        setStoredParticipant({
          id: String(row.id),
          crypteraId: String(row.crypteraId || row.cryptera_id || ""),
          fullName: String(row.fullName || row.full_name || ""),
          email: String(row.normalizedEmail || row.normalized_email || row.email || ""),
          mobileNumber: String(row.mobileNumber || row.mobile_number || ""),
        });
        setParticipant(getStoredParticipant());
      }).catch(() => setParticipant(getStoredParticipant()));
    }
  }, []);

  async function requestAccess(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    const form = new FormData(event.currentTarget);
    try {
      const submittedEmail = String(form.get("email")).trim().toLowerCase();
      setEmail(submittedEmail);
      const data = await participantApi.requestAccessCode(submittedEmail);
      setVerificationId(data.verificationId);
      if (data.devCode) setError(`Local test code: ${data.devCode}`);
      else setError("A verification code has been requested. Enter it below.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Access could not be verified.");
    } finally {
      setLoading(false);
    }
  }

  async function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    const form = new FormData(event.currentTarget);
    try {
      const data = await participantApi.verifyAccessCode(verificationId, String(form.get("code")));
      if (!data.accessToken) throw new Error("The verification response did not include an access token.");
      setAccessToken(data.accessToken);
      const row = await participantApi.participantMe();
      setStoredParticipant({
        id: String(row.id),
        crypteraId: String(row.crypteraId || row.cryptera_id || ""),
        fullName: String(row.fullName || row.full_name || ""),
        email: String(row.normalizedEmail || row.normalized_email || row.email || email),
        mobileNumber: String(row.mobileNumber || row.mobile_number || ""),
      });
      setParticipant(getStoredParticipant());
      setVerificationId("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Access could not be verified.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <ParticipantShell title="My registration" subtitle="View the registration record saved on this device">
      {participant ? (
        <div className="surface rounded-xl p-5">
          <p className="text-xs font-bold uppercase tracking-wide text-[#667085]">Cryptera ID</p>
          <p className="mt-1 text-2xl font-bold text-[#101a2f]">{participant.crypteraId}</p>
          <dl className="mt-5 grid gap-4 border-t border-[#edf0f2] pt-5 sm:grid-cols-2">
            <div><dt className="text-xs text-[#667085]">Name</dt><dd className="mt-1 font-semibold text-[#101a2f]">{participant.fullName}</dd></div>
            <div><dt className="text-xs text-[#667085]">Email</dt><dd className="mt-1 font-semibold text-[#101a2f]">{participant.email}</dd></div>
          </dl>
          <a href="/events" className="mt-5 inline-flex h-10 items-center rounded-md bg-[#101a2f] px-4 text-sm font-bold text-white">Browse events</a>
        </div>
      ) : (
        <div className="surface rounded-xl p-5">
          <p className="mb-4 text-sm text-[#667085]">Request secure access using the email address used for registration.</p>
          {verificationId ? (
            <form onSubmit={verifyCode} className="space-y-4">
              <div><label className="mb-1.5 block text-xs font-semibold text-[#667085]">6-digit verification code</label><Input name="code" inputMode="numeric" pattern="[0-9]{6}" required /></div>
              {error && <div className="rounded-md border border-[#dfe3e8] bg-[#f8f9fb] px-4 py-3 text-sm text-[#667085]">{error}</div>}
              <Button type="submit" className="h-11 w-full" disabled={loading}>{loading ? "Verifying..." : "Verify and open registration"}</Button>
            </form>
          ) : (
            <form onSubmit={requestAccess} className="space-y-4">
              <div><label className="mb-1.5 block text-xs font-semibold text-[#667085]">Email</label><Input name="email" type="email" required /></div>
              {error && <div className="rounded-md border border-[#efcaca] bg-[#fffafa] px-4 py-3 text-sm text-[#b42318]">{error}</div>}
              <Button type="submit" className="h-11 w-full" disabled={loading}>{loading ? "Checking..." : "Continue"}</Button>
            </form>
          )}
        </div>
      )}
    </ParticipantShell>
  );
}
