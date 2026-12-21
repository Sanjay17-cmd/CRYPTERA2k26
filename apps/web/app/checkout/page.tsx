"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ParticipantShell } from "@/components/participant-shell";
import { Button } from "@/components/ui/button";
import { getCart, getStoredParticipant, setCart, type CartItem } from "@/lib/participant";
import { participantApi } from "@/lib/api";

export default function CheckoutPage() {
  const router = useRouter();
  const [cart, setLocalCart] = useState<CartItem[]>([]);
  const [participantId, setParticipantId] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<{ subtotalPaise: number; discountPaise: number; totalPaise: number } | null>(null);
  const [previewing, setPreviewing] = useState(false);

  useEffect(() => {
    const participant = getStoredParticipant();
    setParticipantId(participant?.id || "");
    setLocalCart(getCart());
  }, []);

  useEffect(() => {
    if (!participantId || cart.length === 0) {
      setPreview(null);
      return;
    }
    const items = cart.map((item) => item.itemType === "EVENT"
      ? { itemType: "EVENT", eventId: item.eventId }
      : { itemType: "PACKAGE", packageId: item.packageId });
    setPreviewing(true);
    participantApi.previewOrder({ participantId, idempotencyKey: `preview-${participantId}`, items })
      .then(setPreview)
      .catch((caught) => setError(caught instanceof Error ? caught.message : "The selection could not be previewed."))
      .finally(() => setPreviewing(false));
  }, [cart, participantId]);

  const total = preview?.totalPaise ?? cart.reduce((sum, item) => sum + item.pricePaise, 0);
  function money(paise: number) { return `₹${(paise / 100).toLocaleString("en-IN")}`; }

  function removeItem(index: number) {
    const next = cart.filter((_, itemIndex) => itemIndex !== index);
    setLocalCart(next);
    setCart(next);
  }

  async function createOrder() {
    setError("");
    if (!participantId) {
      setError("Complete registration before checkout.");
      return;
    }
    if (!cart.length) {
      setError("Select at least one event or package.");
      return;
    }
    const idempotencyKey = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `checkout-${Date.now()}`;
    const payload = {
      participantId,
      idempotencyKey,
      items: cart.map((item) => item.itemType === "EVENT"
        ? { itemType: "EVENT", eventId: item.eventId }
        : { itemType: "PACKAGE", packageId: item.packageId }),
    };
    setLoading(true);
    try {
      const order = await participantApi.createOrder(payload);
      localStorage.setItem("cryptera-order", JSON.stringify(order));
      setCart([]);
      if (order.totalPaise === 0 || order.total_paise === 0) {
        router.push("/registration-success");
      } else {
        router.push(`/payment/${encodeURIComponent(order.id)}`);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Order could not be created.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <ParticipantShell title="Checkout" subtitle="Review your selections before payment">
      <div className="surface rounded-xl p-5">
        {!participantId && <div className="mb-4 rounded-md border border-[#efcaca] bg-[#fffafa] px-4 py-3 text-sm text-[#b42318]">
          No registered participant is available on this device. <a href="/register" className="font-bold underline">Register now</a>.
        </div>}
        {cart.length === 0 ? <p className="py-8 text-center text-sm text-[#667085]">Your selection is empty.</p> : <div className="divide-y divide-[#edf0f2]">
          {cart.map((item, index) => <div key={`${item.itemType}-${item.itemType === "EVENT" ? item.eventId : item.packageId}`} className="flex items-center justify-between gap-3 py-4">
            <div><BadgeLabel>{item.itemType}</BadgeLabel><p className="mt-1 font-semibold text-[#101a2f]">{item.name}</p></div>
            <div className="flex items-center gap-3"><strong>{money(item.pricePaise)}</strong><button type="button" onClick={() => removeItem(index)} className="text-sm text-[#667085] underline">Remove</button></div>
          </div>)}
        </div>}
        <div className="mt-4 flex items-center justify-between border-t border-[#edf0f2] pt-4">
          <span className="font-semibold text-[#101a3f]">Total{previewing ? " (verifying...)" : ""}</span>
          <span className="text-xl font-bold text-[#101a2f]">{money(total)}</span>
        </div>
        {error && <div className="mt-4 rounded-md border border-[#efcaca] bg-[#fffafa] px-4 py-3 text-sm text-[#b42318]">{error}</div>}
        <Button type="button" className="mt-5 h-11 w-full" disabled={loading || !cart.length} onClick={createOrder}>{loading ? "Creating order..." : "Create order & continue"}</Button>
      </div>
    </ParticipantShell>
  );
}

function BadgeLabel({ children }: { children: React.ReactNode }) {
  return <span className="inline-block rounded-full bg-[#f2f4f7] px-2 py-0.5 text-[10px] font-bold text-[#667085]">{children}</span>;
}
