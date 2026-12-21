"use client";

import { AlertTriangle, Eye, Save } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function RegistrationPage() {
  return (
    <div className="space-y-5"><div className="flex items-end justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#9a814f]">Registration window</p><h1 className="mt-1 text-2xl font-bold text-[#101a2f]">Registration controls</h1></div><Button variant="outline"><Eye size={16} />Preview form</Button></div>
      <div className="grid gap-5 lg:grid-cols-[1fr_320px]"><Card><CardHeader><CardTitle>Opening and closing</CardTitle></CardHeader><CardContent className="space-y-5"><div className="flex items-center justify-between"><div><p className="text-sm font-bold">Registration enabled</p><p className="text-xs text-[#98a2b3]">Allow new participant submissions</p></div><Badge className="border-[#bde3c7] bg-[#eff8f1] text-[#27743d]">Enabled</Badge></div><div className="grid gap-4 sm:grid-cols-2"><div><label className="mb-1.5 block text-xs font-semibold text-[#667085]">Opens at</label><Input type="datetime-local" defaultValue="2026-02-01T09:00" /></div><div><label className="mb-1.5 block text-xs font-semibold text-[#667085]">Closes at</label><Input type="datetime-local" defaultValue="2026-02-08T23:59" /></div></div><div><label className="mb-1.5 block text-xs font-semibold text-[#667085]">Closed message</label><textarea className="min-h-24 w-full rounded-md border border-[#dfe3e8] px-3 py-2 text-sm outline-none focus:border-[#c3a267]" defaultValue="Registration is currently closed. Please check back during the published registration window." /></div><Button><Save size={16} />Save schedule</Button></CardContent></Card>
      <Card className="border-[#efdddd]"><CardHeader><CardTitle className="text-[#b42318]">Emergency closure</CardTitle></CardHeader><CardContent><div className="grid h-10 w-10 place-items-center rounded-full bg-[#fff1f1] text-[#b42318]"><AlertTriangle size={18} /></div><p className="mt-4 text-sm leading-6 text-[#667085]">Immediately close registration, regardless of the configured schedule.</p><Button variant="danger" className="mt-5 w-full">Close registration now</Button></CardContent></Card></div>
    </div>
  );
}
