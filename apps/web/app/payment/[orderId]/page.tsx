"use client";

import { FormEvent, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ParticipantShell } from "@/components/participant-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { participantApi, type ActiveQr, type OrderSummary } from "@/lib/api";

export default function PaymentPage() {
  const params = useParams<{ orderId: string }>();
  const router = useRouter();
  const [order, setOrder] = useState<OrderSummary | null>(null);
  const [qr, setQr] = useState<ActiveQr | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    Promise.all([
      participantApi.order(params.orderId).then((data) => {
        const raw = data.order as Record<string, unknown>;
        setOrder({
          id: String(raw.id),
          orderNumber: String(raw.order_number ?? raw.orderNumber ?? ""),
          status: String(raw.status ?? ""),
          total_paise: Number(raw.total_paise ?? raw.totalPaise ?? 0),
        });
      }),
      participantApi.activeQr().then((data) => setQr(data.qr)),
    ]).catch((caught) => setError(caught instanceof Error ? caught.message : "Payment details could not be loaded."));
  }, [params.orderId]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!qr) {
      setError("No active payment QR is available.");
      return;
    }
    const form = new FormData(event.currentTarget);
    setLoading(true);
    try {
      const payment = await participantApi.submitPayment({
        orderId: params.orderId,
        transactionReference: String(form.get("transactionReference")),
        amountReportedPaise: Math.round(Number(form.get("amountPaid")) * 100),
        paymentDateTime: new Date(String(form.get("paymentDateTime"))).toISOString(),
        proofObjectKey: String(form.get("proofObjectKey") || "") || undefined,
        qrAccountId: qr.account_id,
        qrVersionId: qr.version_id,
      });
      localStorage.setItem("cryptera-payment", JSON.stringify(payment));
      router.push("/registration-success");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Payment submission failed.");
    } finally {
      setLoading(false);
    }
  }

  const total = order?.totalPaise ?? order?.total_paise;
  return (
    <ParticipantShell title="Payment" subtitle="Manual UPI verification · test environment only">
      <div className="grid gap-4 sm:grid-cols-2">
        <section className="surface rounded-xl p-5">
          <p className="text-xs font-bold uppercase tracking-wide text-[#667085]">Amount due</p>
          <p className="mt-2 text-3xl font-bold text-[#101a2f]">{total != null ? `₹${(total / 100).toLocaleString("en-IN")}` : "Loading..."}</p>
          {order?.orderNumber && <p className="mt-2 text-sm text-[#667085]">Order {order.orderNumber}</p>}
          <div className="mt-5 min-h-32 rounded-lg border border-dashed border-[#c3a267] bg-[#fffdf8] p-6 text-center">
            {qr ? (
              <div>
                <p className="text-sm font-bold text-[#101a2f]">{qr.display_label}</p>
                {qr.upi_id && <p className="mt-2 text-sm text-[#667085]">{qr.upi_id}</p>}
                <p className="mt-1 text-xs text-[#667085]">{qr.account_holder_label}</p>
                <p className="mt-3 text-xs text-[#667085]">QR object: {qr.r2_object_key}</p>
              </div>
            ) : <p className="text-sm text-[#667085]">Active QR unavailable</p>}
          </div>
          <p className="mt-4 text-xs leading-5 text-[#667085]">Do not assume this submission is a confirmed payment. An administrator must verify it manually.</p>
        </section>
        <section className="surface rounded-xl p-5">
          <form onSubmit={submit} className="space-y-4">
            <div><label className="mb-1.5 block text-xs font-semibold text-[#667085]">UPI transaction reference / UTR *</label><Input name="transactionReference" required minLength={1} maxLength={200} /></div>
            <div><label className="mb-1.5 block text-xs font-semibold text-[#667085]">Amount paid (₹) *</label><Input name="amountPaid" type="number" min="0" step="0.01" required /></div>
            <div><label className="mb-1.5 block text-xs font-semibold text-[#667085]">Payment date and time *</label><Input name="paymentDateTime" type="datetime-local" required /></div>
            <div><label className="mb-1.5 block text-xs font-semibold text-[#667085]">Screenshot reference (optional)</label><Input name="proofObjectKey" maxLength={500} placeholder="Uploaded file reference" /></div>
            {error && <div className="rounded-md border border-[#efcaca] bg-[#fffafa] px-4 py-3 text-sm text-[#b42318]">{error}</div>}
            <Button type="submit" className="h-11 w-full" disabled={loading || !qr}>{loading ? "Submitting..." : "Submit payment"}</Button>
          </form>
        </section>
      </div>
    </ParticipantShell>
  );
}
