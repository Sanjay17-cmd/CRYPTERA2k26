import { Activity, CalendarDays, CircleCheck, CreditCard, MailCheck, Package, ReceiptText, Users, XCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const stats = [
  { label: "Total participants", value: "1,248", change: "+84 this week", icon: Users },
  { label: "Confirmed registrations", value: "1,086", change: "87.0% confirmed", icon: CircleCheck },
  { label: "Pending payment submissions", value: "42", change: "8 older than 24h", icon: CreditCard },
  { label: "Verified payments", value: "1,102", change: "₹8.42L received", icon: ReceiptText },
  { label: "Rejected payments", value: "24", change: "9 with mismatch", icon: XCircle },
  { label: "Total order value", value: "₹9.16L", change: "Before refunds", icon: ReceiptText },
  { label: "Event registrations", value: "18 events", change: "Hackathon: 286", icon: CalendarDays },
  { label: "Package registrations", value: "6 packages", change: "Academia: 412", icon: Package },
  { label: "Email responses remaining", value: "164", change: "Verified but not sent", icon: MailCheck },
];

const activity = [
  ["Aarav Singh", "Updated event capacity", "Hackathon", "12 min ago"],
  ["Meera Iyer", "Exported participant CSV", "All participants", "38 min ago"],
  ["Arjun Menon", "Replaced QR version", "Main QR account", "1 hr ago"],
  ["Nikhil Rao", "Created a package", "Academia Pass", "2 hrs ago"],
];

export default function AdminDashboard() {
  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#9a814f]">Admin dashboard</p><h1 className="mt-1 text-2xl font-bold text-[#101a2f]">Good morning, Arjun</h1></div>
        <Badge className="border-[#d7eadc] bg-[#eff8f1] text-[#2f7d46]">System operational</Badge>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return <Card key={stat.label}><CardContent className="p-5"><div className="flex items-start justify-between"><div><p className="text-xs font-semibold text-[#667085]">{stat.label}</p><p className="mt-2 text-2xl font-bold text-[#101a2f]">{stat.value}</p><p className="mt-1 text-xs text-[#98a2b3]">{stat.change}</p></div><div className="grid h-10 w-10 place-items-center rounded-lg bg-[#f7f4ec] text-[#9a814f]"><Icon size={19} /></div></div></CardContent></Card>;
        })}
      </div>
      <div className="grid gap-6 xl:grid-cols-[1.55fr_0.45fr]">
        <Card>
          <CardHeader><CardTitle>Recent activity</CardTitle></CardHeader>
          <CardContent className="overflow-x-auto p-0">
            <Table><TableHeader><TableRow><TableHead>Staff member</TableHead><TableHead>Action</TableHead><TableHead>Target</TableHead><TableHead>Time</TableHead></TableRow></TableHeader>
              <TableBody>{activity.map((row) => <TableRow key={row[1]}>{row.map((cell) => <TableCell key={cell}>{cell}</TableCell>)}</TableRow>)}</TableBody>
            </Table>
          </CardContent>
        </Card>
        <Card><CardHeader><CardTitle>Registration</CardTitle></CardHeader><CardContent>
          <div className="mb-5 flex items-center justify-between"><span className="text-sm text-[#667085]">Status</span><Badge className="border-[#bde3c7] bg-[#eff8f1] text-[#27743d]">Open</Badge></div>
          <div className="space-y-3 text-sm"><div className="flex justify-between"><span className="text-[#667085]">Opened</span><b className="text-[#344054]">1 Feb, 9:00 AM</b></div><div className="flex justify-between"><span className="text-[#667085]">Closes</span><b className="text-[#344054]">8 Feb, 11:59 PM</b></div></div>
          <div className="mt-5 h-2 overflow-hidden rounded-full bg-[#edf0f2]"><div className="h-full w-[68%] rounded-full bg-[#c3a267]" /></div>
        </CardContent></Card>
      </div>
    </div>
  );
}
