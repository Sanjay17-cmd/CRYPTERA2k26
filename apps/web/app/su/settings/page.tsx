"use client";

import { Save } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export default function SettingsPage() {
  return (
    <div className="space-y-5"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#9a814f]">System configuration</p><h1 className="mt-1 text-2xl font-bold text-[#101a2f]">Settings</h1></div>
      <Card><CardHeader><CardTitle>General settings</CardTitle></CardHeader><CardContent className="grid gap-5 md:grid-cols-2"><div><label className="mb-1.5 block text-xs font-semibold text-[#667085]">Event name</label><Input defaultValue="Cryptera 2K26" /></div><div><label className="mb-1.5 block text-xs font-semibold text-[#667085]">Timezone</label><Input value="Asia/Kolkata (IST)" readOnly /></div><div><label className="mb-1.5 block text-xs font-semibold text-[#667085]">Support email</label><Input defaultValue="support@cryptera.in" /></div><div><label className="mb-1.5 block text-xs font-semibold text-[#667085]">Support phone</label><Input defaultValue="+91 98765 43210" /></div><div className="md:col-span-2 flex justify-end"><Button><Save size={16} />Save settings</Button></div></CardContent></Card>
    </div>
  );
}
