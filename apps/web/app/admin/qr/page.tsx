"use client";

import { AlertTriangle, Clock3, History, Replace } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default function QrPage() {
  return (
    <div className="space-y-5">
      <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#9a814f]">Payment assets</p><h1 className="mt-1 text-2xl font-bold text-[#101a2f]">QR management</h1></div>
      <div className="grid gap-5 lg:grid-cols-[300px_1fr]">
        <Card><CardHeader><CardTitle>Active QR</CardTitle></CardHeader><CardContent><div className="grid aspect-square place-items-center rounded-lg border-2 border-dashed border-[#dfe3e8] bg-[#fafafa]"><div className="grid h-36 w-36 place-items-center rounded bg-[#101a2f] text-center text-xs font-bold text-white">CRYPTERA<br />QR CODE</div></div><Badge className="mt-4 border-[#bde3c7] bg-[#eff8f1] text-[#27743d]">Version 4 · Active</Badge></CardContent></Card>
        <div className="space-y-5">
          <Card><CardHeader><CardTitle>Account details</CardTitle></CardHeader><CardContent className="grid gap-5 sm:grid-cols-2"><div><p className="text-xs text-[#98a2b3]">Account label</p><p className="mt-1 font-semibold">Cryptera Registration</p></div><div><p className="text-xs text-[#98a2b3]">UPI ID</p><p className="mt-1 font-semibold">cryptera@okaxis</p></div><div><p className="text-xs text-[#98a2b3]">Last changed</p><p className="mt-1 flex items-center gap-2 text-sm"><Clock3 size={14} />18 Jan 2026, 4:32 PM</p></div><div><p className="text-xs text-[#98a2b3]">Changed by</p><p className="mt-1 font-semibold">Arjun Menon</p></div></CardContent></Card>
          <Card className="border-[#eadfbe]"><CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center"><div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#f7f4ec] text-[#9a814f]"><AlertTriangle size={18} /></div><div className="flex-1"><p className="text-sm font-bold text-[#101a2f]">Replacement warning</p><p className="mt-1 text-xs leading-5 text-[#667085]">Replacing this image will immediately change the QR shown for participants.</p></div><div className="flex gap-2"><Button variant="outline"><History size={16} />History</Button><Button><Replace size={16} />Replace QR</Button></div></CardContent></Card>
        </div>
      </div>
    </div>
  );
}
