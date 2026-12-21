"use client";

import { FormEvent, useEffect, useState } from "react";
import { participantCreateSchema, type RegistrationFormField } from "@cryptera/contracts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

const demoFields: RegistrationFormField[] = [
  { fieldKey: "tshirt_size", label: "T-shirt size", fieldType: "SELECT", required: true, active: true, options: ["S", "M", "L", "XL"], displayOrder: 1, validationRules: {} },
  { fieldKey: "dietary_preference", label: "Dietary preference", fieldType: "SELECT", required: false, active: true, options: ["Vegetarian", "Non-vegetarian", "Vegan"], displayOrder: 2, validationRules: {} },
];

export default function RegisterTestPage() {
  const [fields, setFields] = useState<RegistrationFormField[]>(demoFields);
  const [settings, setSettings] = useState<{ opensAt: string | null; closesAt: string | null; emergencyClosed: boolean }>({
    opensAt: "2026-02-01T09:00:00+05:30",
    closesAt: "2026-02-28T23:59:00+05:30",
    emergencyClosed: false,
  });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch("/api/public/registration-settings").then((r) => r.ok ? r.json() : null).catch(() => null),
      fetch("/api/public/registration-form").then((r) => r.ok ? r.json() : null).catch(() => null),
    ]).then(([settingsResponse, formResponse]) => {
      if (settingsResponse) setSettings(settingsResponse);
      if (formResponse?.fields) setFields(formResponse.fields.filter((field: RegistrationFormField) => field.active));
    });
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    const form = new FormData(event.currentTarget);
    const customAnswers: Record<string, unknown> = {};
    fields.forEach((field) => {
      customAnswers[field.fieldKey] = form.get(field.fieldKey) ?? "";
    });
    const payload = {
      fullName: form.get("fullName"),
      email: form.get("email"),
      mobileNumber: form.get("mobileNumber"),
      institutionName: form.get("institutionName"),
      institutionCity: form.get("institutionCity"),
      institutionState: form.get("institutionState"),
      degreeLevel: form.get("degreeLevel"),
      degreeName: form.get("degreeName"),
      department: form.get("department"),
      studyYear: form.get("studyYear"),
      graduationYear: Number(form.get("graduationYear")),
      customAnswers,
      formVersionId: "00000000-0000-4000-8000-000000000001",
      privacyConsent: form.get("privacyConsent") === "on",
    };

    const now = Date.now();
    if (settings.emergencyClosed) {
      setError("Registration is temporarily closed.");
      return;
    }
    if (settings.opensAt && now < Date.parse(settings.opensAt)) {
      setError("Registration has not opened yet.");
      return;
    }
    if (settings.closesAt && now > Date.parse(settings.closesAt)) {
      setError("Registration has closed.");
      return;
    }

    const parsed = participantCreateSchema.safeParse(payload);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "Please check the form fields.");
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/public/test-registration", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error?.message || body?.message || "Registration could not be submitted.");
      }
      const body = await response.json();
      setSuccess(`Registration successful. Your Cryptera ID is ${body.participantId || body.crypteraId || "CRY26-000185"}.`);
      event.currentTarget.reset();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Registration could not be submitted.");
    } finally {
      setLoading(false);
    }
  }

  function fieldError(field: RegistrationFormField) {
    return field.required ? "Required" : "Optional";
  }

  return (
    <main className="min-h-screen bg-[#f7f4ec] px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-2xl">
        <div className="mb-6 text-center"><div className="mx-auto grid h-12 w-12 place-items-center rounded-full border border-[#c3a267] bg-white text-sm font-bold text-[#9a814f]">C</div><h1 className="mt-3 text-2xl font-bold text-[#101a2f]">Participant registration</h1><p className="mt-1 text-sm text-[#667085]">Cryptera 2K26 · Test registration</p></div>
        <div className="rounded-xl border border-[#e6e1d4] bg-white p-5 shadow-sm sm:p-7">
          {error && <div className="mb-5 rounded-md border border-[#efcaca] bg-[#fffafa] px-4 py-3 text-sm text-[#b42318]">{error}</div>}
          {success && <div className="mb-5 rounded-md border border-[#bde3c7] bg-[#eff8f1] px-4 py-3 text-sm font-semibold text-[#27743d]">{success}</div>}
          <form onSubmit={submit} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2"><label className="mb-1.5 block text-xs font-semibold text-[#667085]">Full name *</label><Input name="fullName" required placeholder="Your full name" /></div>
              <div><label className="mb-1.5 block text-xs font-semibold text-[#667085]">Email address *</label><Input name="email" type="email" required placeholder="you@example.com" /></div>
              <div><label className="mb-1.5 block text-xs font-semibold text-[#667085]">Mobile number *</label><Input name="mobileNumber" inputMode="numeric" required placeholder="10-digit mobile number" /></div>
              <div className="sm:col-span-2"><label className="mb-1.5 block text-xs font-semibold text-[#667085]">Institution name *</label><Input name="institutionName" required placeholder="College or university" /></div>
              <div><label className="mb-1.5 block text-xs font-semibold text-[#667085]">Institution city *</label><Input name="institutionCity" required /></div>
              <div><label className="mb-1.5 block text-xs font-semibold text-[#667085]">Institution state *</label><Input name="institutionState" required /></div>
              <div><label className="mb-1.5 block text-xs font-semibold text-[#667085]">Degree level *</label><Input name="degreeLevel" required placeholder="B.E., B.Tech, MBA..." /></div>
              <div><label className="mb-1.5 block text-xs font-semibold text-[#667085]">Degree name *</label><Input name="degreeName" required placeholder="Bachelor of Engineering" /></div>
              <div><label className="mb-1.5 block text-xs font-semibold text-[#667085]">Department *</label><Input name="department" required /></div>
              <div><label className="mb-1.5 block text-xs font-semibold text-[#667085]">Year of study *</label><Input name="studyYear" required placeholder="I, II, III, IV..." /></div>
              <div><label className="mb-1.5 block text-xs font-semibold text-[#667085]">Graduation year *</label><Input name="graduationYear" type="number" min="2020" max="2100" required placeholder="2027" /></div>
            </div>
            {fields.length > 0 && <div className="border-t border-[#edf0f2] pt-5"><h2 className="mb-4 text-sm font-bold text-[#101a2f]">Additional information</h2><div className="grid gap-4 sm:grid-cols-2">{fields.map((field) => <div key={field.fieldKey}><div className="mb-1.5 flex items-center justify-between"><label className="text-xs font-semibold text-[#667085]">{field.label}{field.required ? " *" : ""}</label><Badge className="border-[#e4e7ec] bg-[#f8f9fb] text-[#667085]">{fieldError(field)}</Badge></div>{field.fieldType === "SELECT" ? <select name={field.fieldKey} required={field.required} className="h-10 w-full rounded-md border border-[#dfe3e8] bg-white px-3 text-sm"><option value="">Select an option</option>{field.options?.map((option) => <option key={option} value={option}>{option}</option>)}</select> : field.fieldType === "TEXTAREA" ? <textarea name={field.fieldKey} required={field.required} className="min-h-24 w-full rounded-md border border-[#dfe3e8] px-3 py-2 text-sm" /> : <Input name={field.fieldKey} type={field.fieldType === "NUMBER" ? "number" : "text"} required={field.required} />}</div>)}</div></div>}
            <label className="flex items-start gap-3 text-sm text-[#667085]"><input name="privacyConsent" type="checkbox" required className="mt-0.5 h-4 w-4 accent-[#101a2f]" /><span>I consent to the use of these details for Cryptera 2K26 registration.</span></label>
            <Button type="submit" className="h-11 w-full" disabled={loading}>{loading ? "Submitting..." : "Submit registration"}</Button>
          </form>
        </div>
      </div>
    </main>
  );
}
