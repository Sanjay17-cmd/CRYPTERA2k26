"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ParticipantShell } from "@/components/participant-shell";
import { Button } from "@/components/ui/button";
import { getCart, setCart, type CartItem } from "@/lib/participant";

export default function CartPage() {
  const [cart, setLocalCart] = useState<CartItem[]>([]);
  useEffect(() => setLocalCart(getCart()), []);
  const remove = (index: number) => {
    const next = cart.filter((_, i) => i !== index);
    setLocalCart(next);
    setCart(next);
  };
  const total = cart.reduce((sum, item) => sum + item.pricePaise, 0);

  return (
    <ParticipantShell title="Your selection" subtitle="Review individual events and packages">
      {cart.length === 0 ? (
        <div className="surface rounded-xl p-8 text-center">
          <p className="text-sm text-[#667085]">Your selection is empty.</p>
          <Button asChild className="mt-4"><Link href="/events">Browse events</Link></Button>
        </div>
      ) : (
        <section className="surface rounded-xl p-5">
          <div className="divide-y divide-[#edf0f2]">
            {cart.map((item, index) => (
              <div key={`${item.itemType}-${item.itemType === "EVENT" ? item.eventId : item.packageId}`} className="flex items-center justify-between gap-3 py-4">
                <div><span className="text-[10px] font-bold text-[#667085]">{item.itemType}</span><p className="mt-1 font-semibold text-[#101a2f]">{item.name}</p></div>
                <div className="flex items-center gap-3">
                  <strong>₹{(item.pricePaise / 100).toLocaleString("en-IN")}</strong>
                  <button type="button" onClick={() => remove(index)} className="text-sm text-[#b42318] underline">Remove</button>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-[#edf0f2] pt-4">
            <span className="font-semibold">Estimated total</span><strong className="text-xl">₹{(total / 100).toLocaleString("en-IN")}</strong>
          </div>
          <p className="mt-2 text-xs text-[#667085]">Final prices and conflicts are verified by the backend at checkout.</p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <Button asChild variant="outline"><Link href="/events">Continue shopping</Link></Button>
            <Button asChild><Link href="/checkout">Proceed to checkout</Link></Button>
          </div>
        </section>
      )}
    </ParticipantShell>
  );
}
