"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { paymentSubmissionCreateSchema } from "@cryptera/contracts";
import { ParticipantShell } from "@/components/participant-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Order = { id: string; orderNumber?: string; totalPaise?: number; total_paise?: number };
type Qr = { id: string; displayLabel?: string; display_label?: string; upiId?: string; upi_id?: string; accountHolderLabel?: string };
type QrVersion = { id: string; r2ObjectKey?: string; r2_object_key?: string; versionNumber?: number };

export default function PaymentPage() {
  const router = useRouter();
  const [orderId, setOrderId] = useState("");
  const [order, setOrder] = useState<Order | null>(null);
  const [qr, setQr] = useState<Qr | null>(null);
  const [version, setVersion] = useState<QrVersion | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("orderId") || "";
    setOrderId(id);
    try {
      const saved = JSON.parse(localStorage.getItem("cryptera-order") || "null");
      if (saved && (!id || saved.id === id)) setOrder(saved);
    } catch {}
    Promise.all([
      fetch("/api/public/orders").then((r) => r.ok ? r.json() : null).catch(() => null),
      fetch("/api/public/active-qr").then((r) => r.ok ? r.json() : null).catch(() => null),
    ]).then(([orderBody, qrBody]) => {
      const orderData = orderBody?.data ?? orderBody;
      const qrData = qrBody?.data ?? qrBody;
      if (id && orderData?.order) setOrder(orderData.order);
      setQr(qrData?.qrAccount ?? qrData?.qr_account ?? qrData?.account ?? null);
      setVersion(qrData?.activeVersion ?? qrData?.active_version ?? qrData?.version ?? null);
    });
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    const currentOrderId = orderId || order?.id;
    if (!currentOrderId) {
      setError("The order could not be found.");
      return;
    }
    if (!qr?.id || !version?.id) {
      setError("No active payment QR is available.");
      return;
    }
    const payload = paymentSubmissionCreateSchema.parse({
      orderId: currentOrderId,
      transactionReference: String(form.get("transactionReference")),
      amountReportedPaise: Math.round(Number(form.get("amountPaid")) * 100),
      paymentDateTime: new Date(String(form.get("paymentDateTime"))).toISOString(),
      proofObjectKey: String(form.get("proofObjectKey") || "") || undefined,
      qrAccountId: qr.id,
      qrVersionId: version.id,
    });
    setLoading(true);
    try {
      const response = await fetch("/api/public/payment-submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || body?.message || "Payment submission failed.");
      const data = body?.data ?? body;
      localStorage.setItem("cryptera-payment", JSON.stringify(data.paymentSubmission ?? data));
      router.push("/registration-success");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Payment submission failed.");
    } finally {
      setLoading(false);
    }
  }

  const total = order?.totalPaise ?? order?.total_paise;

  return (
    <ParticipantShell title="Payment" subtitle="Pay by UPI, then submit your transaction reference">
      <div className="grid gap-4 sm:grid-cols-2">
        <section className="surface rounded-xl p-5">
          <p className="text-xs font-bold uppercase tracking-wide text-[#667085]">Amount due</p>
          <p className="mt-2 text-3xl font-bold text-[#101a2f]">{total != null ? `₹${(total / 100).toLocaleString("en-IN")}` : "Calculating..."}</p>
          {order?.orderNumber && <p className="mt-2 text-sm text-[#667085]">Order {order.orderNumber}</p>}
          <div className="mt-5 rounded-lg border border-dashed border-[#c3a267] bg-[#fffdf8] p-6 text-center">
            {version?.r2ObjectKey || version?.r2_object_key ? <p className="text-xs text-[#667085]">Payment QR: {version.r2ObjectKey || version.r2_object_key}</p> : <p className="text-sm font-semibold text-[#667085]">Active QR unavailable</p>}
          </div>
          {qr && <div className="mt-4"><p className="font-semibold text-[#101a2f]">{qr.displayLabel || qr.display_label}</p>{(qr.upiId || qr.upi_id) && <p className="text-sm text-[#667085]">{qr.upiId || qr.upi_id}</p>}<p className="text-xs text-[#667085]">{qr.accountHolderLabel}</p></div>}
        </section>
        <section className="surface rounded-xl p-5">
          <form onSubmit={submit} className="space-y-4">
            <div><label className="mb-1.5 block text-xs font-semibold text-[#667085]">UPI transaction reference / UTR *</label><Input name="transactionReference" required minLength={1} maxLength={200} placeholder="Enter UTR" /></div>
            <div><label className="mb-1.5 block text-xs font-semibold text-[#667085]">Amount paid (₹) *</label><Input name="amountPaid" type="number" min="0" step="0.01" required /></div>
            <div><label className="mb-1.5 block text-xs font-semibold text-[#667085]">Payment date and time *</label><Input name="paymentDateTime" type="datetime-local" required /></div>
            <div><label className="mb-1.5 block text-xs font-semibold text-[#667085]">Payment screenshot reference (optional)</label><Input name="proofObjectKey" maxLength={500} placeholder="Uploaded file reference" /></div>
            {error && <div className="rounded-md border border-[#efcaca] bg-[#fffafa] px-4 py-3 text-sm text-[#b42318]">{error}</div>}
            <Button type="submit" className="h-11 w-full" disabled={loading}>{loading ? "Submitting..." : "Submit payment"}</Button>
          </form>
        </section>
      </div>
    </ParticipantShell>
  );
}
