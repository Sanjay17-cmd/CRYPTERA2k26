import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Users, CalendarDays, ShieldCheck, Database } from "lucide-react";

export default function SuDashboard() {
  const stats = [
    ["Staff accounts", "12", "3 admins active", Users],
    ["Total events", "18", "14 active", CalendarDays],
    ["Security status", "Protected", "Password configured", ShieldCheck],
    ["Database", "Healthy", "Local D1", Database],
  ] as const;
  return (
    <div className="space-y-6">
      <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#9a814f]">Superuser console</p><h1 className="mt-1 text-2xl font-bold text-[#101a2f]">System overview</h1></div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{stats.map(([label, value, detail, Icon]) => <Card key={label}><CardContent className="p-5"><div className="flex items-start justify-between"><div><p className="text-xs font-semibold text-[#667085]">{label}</p><p className="mt-2 text-xl font-bold text-[#101a2f]">{value}</p><p className="mt-1 text-xs text-[#98a2b3]">{detail}</p></div><div className="grid h-10 w-10 place-items-center rounded-lg bg-[#f7f4ec] text-[#9a814f]"><Icon size={19} /></div></div></CardContent></Card>)}</div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Registration control</CardTitle></CardHeader><CardContent><div className="flex items-center justify-between"><span className="text-sm text-[#667085]">Current status</span><Badge className="border-[#bde3c7] bg-[#eff8f1] text-[#27743d]">Open</Badge></div><div className="mt-5 space-y-3 text-sm"><div className="flex justify-between"><span className="text-[#667085]">Opens</span><b>1 Feb, 9:00 AM</b></div><div className="flex justify-between"><span className="text-[#667085]">Closes</span><b>8 Feb, 11:59 PM</b></div><div className="flex justify-between"><span className="text-[#667085]">Form version</span><b>v3</b></div></div></CardContent></Card>
        <Card><CardHeader><CardTitle>Recent system actions</CardTitle></CardHeader><CardContent className="space-y-4">{["Payment password changed", "Staff permission updated", "Registration form published"].map((action, i) => <div key={action} className="flex items-center gap-3"><div className="grid h-8 w-8 place-items-center rounded-full bg-[#f7f4ec] text-xs font-bold text-[#9a814f]">{i + 1}</div><div className="flex-1"><p className="text-sm font-semibold text-[#344054]">{action}</p><p className="text-xs text-[#98a2b3]">{i + 1} {i === 0 ? "hour" : "hours"} ago</p></div></div>)}</CardContent></Card>
      </div>
    </div>
  );
}
