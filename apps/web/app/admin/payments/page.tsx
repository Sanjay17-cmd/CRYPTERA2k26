"use client";

import { useMemo, useState } from "react";
import { Download, LockKeyhole, Search, ShieldCheck, UnlockKeyhole } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { downloadCsv, downloadXlsx } from "@/lib/export";

type PaymentStatus = "PENDING" | "UNDER_REVIEW" | "VERIFIED" | "REJECTED";

const payments = [
  { id: "PAY-1042", crypteraId: "CRY26-000184", name: "Ananya Krishnan", email: "ananya@psg.edu", order: "ORD-260184", purchase: "Hackathon + Academia Pass", expected: 1899, reported: 1899, utr: "UPI10428471", submitted: "22 Jan, 10:42 AM", qr: "Main QR", version: "v4", status: "PENDING" as PaymentStatus, claimedBy: "", reviewTime: "", verifiedBy: "", verificationTime: "", college: "PSG College" },
  { id: "PAY-1041", crypteraId: "CRY26-000183", name: "Rahul Menon", email: "rahul@iitm.ac.in", order: "ORD-260183", purchase: "Hackathon", expected: 499, reported: 499, utr: "UPI10418302", submitted: "22 Jan, 10:18 AM", qr: "Main QR", version: "v4", status: "UNDER_REVIEW" as PaymentStatus, claimedBy: "Arjun Menon", reviewTime: "22 Jan, 10:21 AM", verifiedBy: "", verificationTime: "", college: "IIT Madras" },
  { id: "PAY-1038", crypteraId: "CRY26-000181", name: "Dev Patel", email: "dev@ssn.edu.in", order: "ORD-260181", purchase: "CodeSprint", expected: 399, reported: 399, utr: "UPI10388192", submitted: "21 Jan, 6:04 PM", qr: "Sponsor QR", version: "v2", status: "VERIFIED" as PaymentStatus, claimedBy: "Meera Iyer", reviewTime: "21 Jan, 6:12 PM", verifiedBy: "Meera Iyer", verificationTime: "21 Jan, 6:14 PM", college: "SSN College" },
  { id: "PAY-1035", crypteraId: "CRY26-000182", name: "Sana Farooq", email: "sana@crescent.edu", order: "ORD-260182", purchase: "Design Summit", expected: 599, reported: 450, utr: "UPI10356001", submitted: "21 Jan, 4:31 PM", qr: "Main QR", version: "v3", status: "REJECTED" as PaymentStatus, claimedBy: "Arjun Menon", reviewTime: "21 Jan, 4:44 PM", verifiedBy: "Meera Iyer", verificationTime: "21 Jan, 4:46 PM", college: "Crescent University" },
];

const statusStyles: Record<PaymentStatus, string> = {
  PENDING: "border-[#f0d9a8] bg-[#fff8e8] text-[#886a2b]",
  UNDER_REVIEW: "border-[#bcd0ea] bg-[#eef5ff] text-[#315b91]",
  VERIFIED: "border-[#bde3c7] bg-[#eff8f1] text-[#27743d]",
  REJECTED: "border-[#efcaca] bg-[#fff1f1] text-[#b42318]",
};

export default function PaymentsPage() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [selected, setSelected] = useState<(typeof payments)[number] | null>(null);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");

  const filtered = useMemo(() => payments.filter((payment) => {
    const matchesSearch = `${payment.crypteraId} ${payment.name} ${payment.utr} ${payment.order}`.toLowerCase().includes(search.toLowerCase());
    return matchesSearch && (status === "ALL" || payment.status === status);
  }), [search, status]);

  function claim(payment: (typeof payments)[number]) {
    payment.status = "UNDER_REVIEW";
    payment.claimedBy = "Arjun Menon";
    payment.reviewTime = "22 Jan, 11:02 AM";
    setSelected({ ...payment });
  }

  function exportData(format: "csv" | "xlsx") {
    const rows = filtered.map((payment) => ({
      "Cryptera ID": payment.crypteraId,
      Name: payment.name,
      Email: payment.email,
      "Order number": payment.order,
      Purchase: payment.purchase,
      "Amount expected": payment.expected,
      "Amount reported": payment.reported,
      UTR: payment.utr,
      "Payment date": payment.submitted,
      "QR account": payment.qr,
      "QR version": payment.version,
      Status: payment.status,
      "Verified by": payment.verifiedBy,
      "Verification time": payment.verificationTime,
    }));
    const columns = Object.keys(rows[0] ?? { "Cryptera ID": "" }) as (keyof (typeof rows)[number])[];
    if (format === "csv") downloadCsv("payment-reviews.csv", rows, columns);
    else downloadXlsx("payment-reviews.xlsx", rows, columns);
  }

  function verify() {
    if (!password) {
      setPasswordError("Enter the shared payment-verification password.");
      return;
    }
    if (password !== "demo-verification") {
      setPasswordError("Incorrect password.");
      return;
    }
    setPasswordError("");
    setPasswordOpen(false);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#9a814f]">Payment operations</p><h1 className="mt-1 text-2xl font-bold text-[#101a2f]">Payment reviews</h1></div>
        <div className="flex gap-2"><Button variant="outline" onClick={() => exportData("csv")}><Download size={16} />CSV</Button><Button variant="outline" onClick={() => exportData("xlsx")}><Download size={16} />XLSX</Button></div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[["Pending", 1, "Awaiting claim"], ["Under review", 1, "Claimed by admin"], ["Verified", 1, "Confirmed payments"], ["Rejected", 1, "Requires follow-up"]].map(([label, value, detail]) => (
          <Card key={String(label)}><CardContent className="p-5"><p className="text-xs font-semibold text-[#667085]">{label}</p><p className="mt-2 text-2xl font-bold text-[#101a2f]">{value}</p><p className="mt-1 text-xs text-[#98a2b3]">{detail}</p></CardContent></Card>
        ))}
      </div>

      <Card><CardContent className="p-4">
        <div className="grid gap-3 md:grid-cols-[1fr_180px_160px_160px]">
          <div className="relative"><Search className="absolute left-3 top-3 text-[#98a2b3]" size={16} /><Input value={search} onChange={(event) => setSearch(event.target.value)} className="pl-9" placeholder="Search ID, name, order or UTR" /></div>
          <select value={status} onChange={(event) => setStatus(event.target.value)} className="h-10 rounded-md border border-[#dfe3e8] bg-white px-3 text-sm"><option value="ALL">All statuses</option><option>PENDING</option><option>UNDER_REVIEW</option><option>VERIFIED</option><option>REJECTED</option></select>
          <select className="h-10 rounded-md border border-[#dfe3e8] bg-white px-3 text-sm"><option>All colleges</option><option>PSG College</option><option>IIT Madras</option></select>
          <select className="h-10 rounded-md border border-[#dfe3e8] bg-white px-3 text-sm"><option>All reviewers</option><option>Arjun Menon</option><option>Meera Iyer</option></select>
        </div>
      </CardContent></Card>

      <Card><CardHeader><CardTitle>Payment submissions</CardTitle></CardHeader><CardContent className="overflow-x-auto p-0">
        <Table><TableHeader><TableRow><TableHead>Payment</TableHead><TableHead>Participant</TableHead><TableHead>Purchase</TableHead><TableHead>Amount</TableHead><TableHead>UTR</TableHead><TableHead>Submitted</TableHead><TableHead>Status / claim</TableHead><TableHead className="text-right">Action</TableHead></TableRow></TableHeader>
          <TableBody>{filtered.map((payment) => <TableRow key={payment.id}>
            <TableCell><b>{payment.id}</b><div className="mt-1 text-xs text-[#98a2b3]">{payment.order}</div></TableCell>
            <TableCell><b>{payment.name}</b><div className="mt-1 text-xs text-[#667085]">{payment.crypteraId}</div><div className="text-xs text-[#98a2b3]">{payment.email}</div></TableCell>
            <TableCell>{payment.purchase}<div className="mt-1 text-xs text-[#98a2b3]">{payment.qr} · {payment.version}</div></TableCell>
            <TableCell><b>₹{payment.reported}</b><div className="mt-1 text-xs text-[#667085]">Expected ₹{payment.expected}</div>{payment.reported !== payment.expected && <div className="mt-1 text-xs font-bold text-[#b42318]">Mismatch</div>}</TableCell>
            <TableCell className="font-mono text-xs">{payment.utr}</TableCell>
            <TableCell className="whitespace-nowrap">{payment.submitted}</TableCell>
            <TableCell><Badge className={statusStyles[payment.status]}>{payment.status.replace("_", " ")}</Badge>{payment.claimedBy && <div className="mt-1 text-xs text-[#667085]">Claimed by {payment.claimedBy}</div>}</TableCell>
            <TableCell className="text-right">
              {payment.status === "PENDING" ? <Button size="sm" variant="outline" onClick={() => claim(payment)}><LockKeyhole size={14} />Claim</Button> : <Button size="sm" variant="outline" onClick={() => setSelected(payment)}>Review</Button>}
            </TableCell>
          </TableRow>)}</TableBody>
        </Table>
      </CardContent></Card>

      {selected && <div className="fixed inset-0 z-50 flex justify-end bg-[#101a2f]/35" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}>
        <div className="h-full w-full max-w-lg overflow-y-auto bg-white p-6 shadow-2xl">
          <div className="flex items-start justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#9a814f]">Payment {selected.id}</p><h2 className="mt-1 text-xl font-bold">{selected.name}</h2></div><Button variant="ghost" size="sm" onClick={() => setSelected(null)}>Close</Button></div>
          <div className="mt-5 grid grid-cols-2 gap-3">
            {[["Cryptera ID", selected.crypteraId], ["Order", selected.order], ["Email", selected.email], ["College", selected.college], ["Purchase", selected.purchase], ["QR", `${selected.qr} · ${selected.version}`], ["Expected", `₹${selected.expected}`], ["Reported", `₹${selected.reported}`], ["UTR", selected.utr], ["Submitted", selected.submitted]].map(([label, value]) => <div key={label} className="rounded-lg border border-[#edf0f2] p-3"><p className="text-xs text-[#98a2b3]">{label}</p><p className="mt-1 text-sm font-semibold text-[#344054]">{value}</p></div>)}
          </div>
          {selected.claimedBy && <div className="mt-5 rounded-lg border border-[#cbd9ea] bg-[#f5f8fc] p-4 text-sm"><div className="flex items-center gap-2 font-semibold"><UnlockKeyhole size={16} />Review claimed by {selected.claimedBy}</div><p className="mt-1 text-xs text-[#667085]">Claim active until 22 Jan, 11:32 AM</p></div>}
          <div className="mt-5 space-y-3"><label className="block text-sm font-semibold">Amount actually received</label><Input defaultValue={selected.reported} /><label className="block text-sm font-semibold">Review notes</label><textarea className="min-h-24 w-full rounded-md border border-[#dfe3e8] p-3 text-sm" placeholder="Bank/merchant check notes" /></div>
          {selected.reported !== selected.expected && <div className="mt-4 rounded-lg border border-[#efcaca] bg-[#fffafa] p-3 text-sm text-[#b42318]">Amount mismatch: this payment cannot be confirmed automatically.</div>}
          <div className="mt-6 flex gap-2"><Button className="flex-1" onClick={() => setPasswordOpen(true)} disabled={selected.status === "VERIFIED"}><ShieldCheck size={16} />Confirm payment</Button><Button variant="danger" className="flex-1" onClick={() => setSelected(null)}>Reject</Button></div>
          {selected.verifiedBy && <div className="mt-5 text-xs text-[#667085]">Verified by {selected.verifiedBy} at {selected.verificationTime}</div>}
        </div>
      </div>}

      {passwordOpen && <div className="fixed inset-0 z-[60] grid place-items-center bg-[#101a2f]/45 p-4"><div className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl"><div className="flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-full bg-[#f7f4ec] text-[#9a814f]"><LockKeyhole size={18} /></div><div><h2 className="font-bold">Payment verification</h2><p className="text-xs text-[#98a2b3]">Shared verification password required</p></div></div><Input type="password" className="mt-5" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter shared password" />{passwordError && <p className="mt-2 text-xs font-semibold text-[#b42318]">{passwordError}</p>}<div className="mt-5 flex justify-end gap-2"><Button variant="outline" onClick={() => { setPasswordOpen(false); setPasswordError(""); }}>Cancel</Button><Button onClick={verify}>Verify and confirm</Button></div></div></div>}
    </div>
  );
}
