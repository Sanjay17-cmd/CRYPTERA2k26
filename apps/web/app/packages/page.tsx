"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { participantApi, type PackageRow } from "@/lib/api";
import { ParticipantShell } from "@/components/participant-shell";
import { Button } from "@/components/ui/button";
import { getCart, setCart, type CartItem } from "@/lib/participant";

export default function PackagesPage() {
  const [packages, setPackages] = useState<PackageRow[]>([]);
  const [cart, setLocalCart] = useState<CartItem[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    setLocalCart(getCart());
    participantApi.packages().then(async (data) => {
      const rows = await Promise.all(data.packages.map(async (pkg) => {
        try { return await participantApi.packageById(pkg.id); } catch { return pkg; }
      }));
      setPackages(rows);
    }).catch((caught) => setError(caught.message));
  }, []);

  function toggle(pkg: PackageRow) {
    const existing = cart.find((item) => item.itemType === "PACKAGE" && item.packageId === pkg.id);
    const next = existing
      ? cart.filter((item) => item !== existing)
      : [...cart, { itemType: "PACKAGE" as const, packageId: pkg.id, name: pkg.name, pricePaise: pkg.price_paise ?? 0 }];
    setLocalCart(next);
    setCart(next);
  }

  return (
    <ParticipantShell title="Packages" subtitle="Bundles with package prices calculated by the backend">
      {error && <div className="mb-4 rounded-md border border-[#efcaca] bg-[#fffafa] px-4 py-3 text-sm text-[#b42318]">{error}</div>}
      {packages.length === 0 ? <div className="surface rounded-xl p-8 text-center text-sm text-[#667085]">No packages are currently available.</div> : (
        <div className="grid gap-4 sm:grid-cols-2">
          {packages.map((pkg) => {
            const selected = cart.some((item) => item.itemType === "PACKAGE" && item.packageId === pkg.id);
            return (
              <article key={pkg.id} className="surface rounded-xl p-5">
                <div className="flex items-start justify-between gap-3"><h2 className="font-bold text-[#101a2f]">{pkg.name}</h2><strong>₹{((pkg.price_paise ?? 0) / 100).toLocaleString("en-IN")}</strong></div>
                {pkg.description && <p className="mt-2 text-sm text-[#667085]">{pkg.description}</p>}
                {pkg.events?.length ? <ul className="mt-3 space-y-1 text-sm text-[#667085]">{pkg.events.map((event) => <li key={event.id}>• {event.name}</li>)}</ul> : null}
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <Button asChild variant="outline"><Link href={`/events?package=${pkg.slug}`}>View events</Link></Button>
                  <Button variant={selected ? "outline" : "default"} onClick={() => toggle(pkg)}>{selected ? "Remove" : "Select"}</Button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </ParticipantShell>
  );
}
