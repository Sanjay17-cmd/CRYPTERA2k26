"use client";

import { Clock3, KeyRound, Save } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export default function SecurityPage() {
  return (
    <div className="space-y-5"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#9a814f]">Verification security</p><h1 className="mt-1 text-2xl font-bold text-[#101a2f]">Security</h1></div>
      <div className="grid gap-5 lg:grid-cols-2"><Card><CardHeader><CardTitle>Shared payment verification password</CardTitle></CardHeader><CardContent className="space-y-4"><div className="grid h-10 w-10 place-items-center rounded-lg bg-[#f7f4ec] text-[#9a814f]"><KeyRound size={18} /></div><div><label className="mb-1.5 block text-xs font-semibold text-[#667085]">New password</label><Input type="password" placeholder="Enter a strong password" /></div><div><label className="mb-1.5 block text-xs font-semibold text-[#667085]">Confirm password</label><Input type="password" placeholder="Repeat the password" /></div><Button><Save size={16} />Change password</Button></CardContent></Card>
      <Card><CardHeader><CardTitle>Password status</CardTitle></CardHeader><CardContent><div className="flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-full bg-[#eff8f1] text-[#27743d]"><Clock3 size={18} /></div><div><p className="text-sm font-bold text-[#101a2f]">Last changed</p><p className="mt-1 text-sm text-[#667085]">18 January 2026, 4:32 PM</p></div></div><p className="mt-5 rounded-md bg-[#f8f9fb] px-3 py-2 text-xs leading-5 text-[#667085]">The actual password and hash are never displayed in this interface.</p></CardContent></Card></div>
    </div>
  );
}
