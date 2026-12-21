"use client";

import { Plus } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const packages = [
  { name: "Wizards' Pass", price: "₹899", original: "₹1,047", events: ["The Cryptic Hunt", "AI Ideathon", "Potteriana"], active: true },
  { name: "Tech Circle", price: "₹749", original: "₹798", events: ["AI Ideathon", "Code Relay"], active: true },
  { name: "Culture Weekend", price: "₹499", original: "₹548", events: ["Potteriana", "Theatre Night"], active: true },
];

export default function PackagesPage() {
  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#9a814f]">Bundled access</p><h1 className="mt-1 text-2xl font-bold text-[#101a2f]">Packages</h1></div><Button><Plus size={16} />Create package</Button></div>
      <div className="grid gap-5 lg:grid-cols-3">{packages.map((pkg) => <Card key={pkg.name}><CardHeader className="flex-row items-start justify-between"><div><CardTitle>{pkg.name}</CardTitle><p className="mt-1 text-xs text-[#98a2b3]">Version 3</p></div><Badge className="border-[#bde3c7] bg-[#eff8f1] text-[#27743d]">Active</Badge></CardHeader><CardContent><p className="text-xs font-semibold uppercase tracking-wider text-[#667085]">Included events</p><div className="mt-2 space-y-2">{pkg.events.map((event) => <div key={event} className="rounded-md border border-[#edf0f2] px-3 py-2 text-sm">{event}</div>)}</div><div className="mt-5 flex items-end justify-between border-t border-[#edf0f2] pt-4"><div><p className="text-xs text-[#98a2b3]">Package price</p><p className="text-xl font-bold text-[#101a2f]">{pkg.price}</p></div><div className="text-right"><p className="text-xs text-[#98a2b3]">Original total</p><p className="text-sm line-through text-[#667085]">{pkg.original}</p></div></div><Button variant="outline" className="mt-4 w-full">Edit package</Button></CardContent></Card>)}</div>
    </div>
  );
}
