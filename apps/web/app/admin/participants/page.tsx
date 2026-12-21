"use client";

import { useMemo, useState } from "react";
import { Download, MailCheck, Search, SlidersHorizontal } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { downloadCsv, downloadXlsx } from "@/lib/export";

const participants = [
  { id: "CRY26-000184", name: "Ananya Krishnan", email: "ananya@psg.edu", mobile: "9876543210", college: "PSG College", degree: "B.E.", department: "CSE", year: "III", event: "Hackathon", pack: "Academia Pass", payment: "VERIFIED", registration: "CONFIRMED", emailStatus: "NOT_SENT", registrationDate: "22 Jan 2026" },
  { id: "CRY26-000183", name: "Rahul Menon", email: "rahul@iitm.ac.in", mobile: "9842012345", college: "IIT Madras", degree: "B.Tech", department: "ECE", year: "II", event: "Hackathon", pack: "None", payment: "PENDING", registration: "PENDING", emailStatus: "NOT_SENT", registrationDate: "22 Jan 2026" },
  { id: "CRY26-000182", name: "Sana Farooq", email: "sana@crescent.edu", mobile: "9000012345", college: "Crescent University", degree: "B.Sc", department: "Design", year: "III", event: "Design Summit", pack: "None", payment: "REJECTED", registration: "CANCELLED", emailStatus: "NOT_SENT", registrationDate: "21 Jan 2026" },
  { id: "CRY26-000181", name: "Dev Patel", email: "dev@ssn.edu.in", mobile: "9444400001", college: "SSN College", degree: "B.E.", department: "IT", year: "IV", event: "CodeSprint", pack: "Academia Pass", payment: "VERIFIED", registration: "CONFIRMED", emailStatus: "SENT", registrationDate: "21 Jan 2026" },
  { id: "CRY26-000180", name: "Ishita Bose", email: "ishita@jain.ac.in", mobile: "9888801234", college: "Jain University", degree: "MBA", department: "Business", year: "I", event: "PitchFest", pack: "Delegate Pass", payment: "VERIFIED", registration: "CONFIRMED", emailStatus: "NOT_SENT", registrationDate: "20 Jan 2026" },
];

export default function ParticipantsPage() {
  const [participantRows, setParticipantRows] = useState(participants);
  const [search, setSearch] = useState("");
  const [college, setCollege] = useState("ALL");
  const [payment, setPayment] = useState("ALL");
  const [registration, setRegistration] = useState("ALL");
  const [emailStatus, setEmailStatus] = useState("ALL");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedParticipant, setSelectedParticipant] = useState<(typeof participants)[number] | null>(null);
  const [columnMenu, setColumnMenu] = useState(false);

  const filtered = useMemo(() => participantRows.filter((participant) => {
    const matchesSearch = `${participant.id} ${participant.name} ${participant.email} ${participant.mobile}`.toLowerCase().includes(search.toLowerCase());
    return matchesSearch
      && (college === "ALL" || participant.college === college)
      && (payment === "ALL" || participant.payment === payment)
      && (registration === "ALL" || participant.registration === registration)
      && (emailStatus === "ALL" || participant.emailStatus === emailStatus);
  }), [participantRows, search, college, payment, registration, emailStatus]);

  function toggleSelected(id: string) {
    setSelectedIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }

  function markSelectedSent() {
    setParticipantRows((current) => current.map((participant) => selectedIds.includes(participant.id) ? { ...participant, emailStatus: "SENT" } : participant));
  }

  function exportSelected(format: "csv" | "xlsx") {
    const rows = participantRows.filter((participant) => selectedIds.includes(participant.id)).map((participant) => ({ Email: participant.email, Name: participant.name, "Cryptera ID": participant.id }));
    if (format === "csv") downloadCsv("selected-email-addresses.csv", rows, ["Email", "Name", "Cryptera ID"]);
    else downloadXlsx("selected-email-addresses.xlsx", rows, ["Email", "Name", "Cryptera ID"]);
  }

  function exportData(format: "csv" | "xlsx") {
    const rows = filtered.map((participant) => ({
      "Cryptera ID": participant.id,
      Name: participant.name,
      Email: participant.email,
      Mobile: participant.mobile,
      College: participant.college,
      Degree: participant.degree,
      Department: participant.department,
      Year: participant.year,
      Event: participant.event,
      Package: participant.pack,
      "Payment status": participant.payment,
      "Registration status": participant.registration,
      "Email response": participant.emailStatus,
      "Registration date": participant.registrationDate,
    }));
    const columns = Object.keys(rows[0] ?? { "Cryptera ID": "" }) as (keyof (typeof rows)[number])[];
    if (format === "csv") downloadCsv("participants.csv", rows, columns);
    else downloadXlsx("participants.xlsx", rows, columns);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#9a814f]">Participant records</p><h1 className="mt-1 text-2xl font-bold text-[#101a2f]">Participants</h1></div>
        <div className="relative flex gap-2">
          <Button variant="outline" onClick={() => setColumnMenu((open) => !open)}><SlidersHorizontal size={16} />Columns</Button>
          <Button variant="outline" onClick={() => exportData("csv")}><Download size={16} />CSV</Button>
          <Button variant="outline" onClick={() => exportData("xlsx")}><Download size={16} />XLSX</Button>
          {columnMenu && <div className="absolute right-0 top-12 z-20 w-52 rounded-lg border border-[#e6e9ed] bg-white p-3 text-xs shadow-lg"><p className="font-bold">Export columns</p><div className="mt-2 space-y-2 text-[#667085]">{["Profile", "Orders", "Payments", "Registration", "Email response"].map((column) => <label key={column} className="flex items-center gap-2"><input type="checkbox" defaultChecked />{column}</label>)}</div></div>}
        </div>
      </div>

      <Card><CardContent className="p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2"><MailCheck size={18} className="text-[#9a814f]" /><div><p className="text-sm font-bold">Manual email response tracking</p><p className="text-xs text-[#98a2b3]">{selectedIds.length} selected · {participantRows.filter((participant) => participant.emailStatus === "NOT_SENT").length} responses pending</p></div></div>
          <div className="flex flex-wrap gap-2"><select value={emailStatus} onChange={(event) => setEmailStatus(event.target.value)} className="h-9 rounded-md border border-[#dfe3e8] bg-white px-3 text-sm"><option value="ALL">All email states</option><option value="NOT_SENT">Not sent</option><option value="SENT">Sent</option></select><Button size="sm" variant="outline" disabled={!selectedIds.length} onClick={() => exportSelected("csv")}>Export selected CSV</Button><Button size="sm" disabled={!selectedIds.length} onClick={markSelectedSent}>Mark selected sent</Button></div>
        </div>
      </CardContent></Card>

      <Card>
        <CardContent className="p-4">
          <div className="grid gap-3 lg:grid-cols-[1fr_repeat(4,150px)]">
            <div className="relative"><Search className="absolute left-3 top-3 text-[#98a2b3]" size={16} /><Input value={search} onChange={(event) => setSearch(event.target.value)} className="pl-9" placeholder="Search ID, name, email or mobile" /></div>
            <select value={college} onChange={(event) => setCollege(event.target.value)} className="h-10 rounded-md border border-[#dfe3e8] bg-white px-3 text-sm text-[#667085]"><option value="ALL">All colleges</option>{participantRows.map((participant) => <option key={participant.college}>{participant.college}</option>)}</select>
            <select value={payment} onChange={(event) => setPayment(event.target.value)} className="h-10 rounded-md border border-[#dfe3e8] bg-white px-3 text-sm text-[#667085]"><option value="ALL">Payment status</option><option>PENDING</option><option>VERIFIED</option><option>REJECTED</option></select>
            <select value={registration} onChange={(event) => setRegistration(event.target.value)} className="h-10 rounded-md border border-[#dfe3e8] bg-white px-3 text-sm text-[#667085]"><option value="ALL">Registration status</option><option>CONFIRMED</option><option>PENDING</option><option>CANCELLED</option></select>
            <Button variant="outline" size="icon" aria-label="More filters"><SlidersHorizontal size={16} /></Button>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex-row items-center justify-between"><CardTitle>All participants</CardTitle><span className="text-xs text-[#98a2b3]">{filtered.length} records</span></CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <Table><TableHeader><TableRow><TableHead className="w-10"><input type="checkbox" aria-label="Select all" onChange={(event) => setSelectedIds(event.target.checked ? filtered.map((participant) => participant.id) : [])} /></TableHead><TableHead>ID</TableHead><TableHead>Name</TableHead><TableHead>Email</TableHead><TableHead>College</TableHead><TableHead>Event / package</TableHead><TableHead>Payment</TableHead><TableHead>Registration</TableHead><TableHead>Email</TableHead></TableRow></TableHeader>
            <TableBody>{filtered.map((participant) => <TableRow key={participant.id}>
              <TableCell><input type="checkbox" checked={selectedIds.includes(participant.id)} onChange={() => toggleSelected(participant.id)} aria-label={`Select ${participant.name}`} /></TableCell>
              <TableCell><button className="font-bold text-[#101a2f] hover:text-[#9a814f]" onClick={() => setSelectedParticipant(participant)}>{participant.id}</button></TableCell>
              <TableCell>{participant.name}</TableCell><TableCell>{participant.email}</TableCell><TableCell>{participant.college}</TableCell><TableCell>{participant.event}<div className="mt-1 text-xs text-[#98a2b3]">{participant.pack}</div></TableCell>
              <TableCell><Badge className={participant.payment === "VERIFIED" ? "border-[#bde3c7] bg-[#eff8f1] text-[#27743d]" : participant.payment === "REJECTED" ? "border-[#efcaca] bg-[#fff1f1] text-[#b42318]" : "border-[#f0d9a8] bg-[#fff8e8] text-[#886a2b]"}>{participant.payment}</Badge></TableCell>
              <TableCell><Badge className={participant.registration === "CONFIRMED" ? "border-[#bde3c7] bg-[#eff8f1] text-[#27743d]" : "border-[#e4e7ec] bg-[#f8f9fb] text-[#667085]"}>{participant.registration}</Badge></TableCell>
              <TableCell><Badge className={participant.emailStatus === "SENT" ? "border-[#bde3c7] bg-[#eff8f1] text-[#27743d]" : "border-[#e4e7ec] bg-[#f8f9fb] text-[#667085]"}>{participant.emailStatus}</Badge></TableCell>
            </TableRow>)}</TableBody>
          </Table>
        </CardContent>
      </Card>
      <div className="flex items-center justify-between text-sm"><span className="text-[#667085]">Showing 1–5 of 1,248</span><div className="flex gap-2"><Button variant="outline" size="sm" disabled>Previous</Button><Button variant="outline" size="sm">Next</Button></div></div>
      {selectedParticipant && <div className="fixed inset-0 z-50 flex justify-end bg-[#101a2f]/35" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedParticipant(null); }}><div className="h-full w-full max-w-lg overflow-y-auto bg-white p-6 shadow-2xl"><div className="flex items-start justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#9a814f]">Participant profile</p><h2 className="mt-1 text-xl font-bold">{selectedParticipant.name}</h2></div><Button variant="ghost" size="sm" onClick={() => setSelectedParticipant(null)}>Close</Button></div><div className="mt-5 grid grid-cols-2 gap-3">{[["Cryptera ID", selectedParticipant.id], ["Email", selectedParticipant.email], ["Mobile", selectedParticipant.mobile], ["College", selectedParticipant.college], ["Degree", selectedParticipant.degree], ["Department", selectedParticipant.department], ["Year", selectedParticipant.year], ["Registration date", selectedParticipant.registrationDate]].map(([label, value]) => <div key={label} className="rounded-lg border border-[#edf0f2] p-3"><p className="text-xs text-[#98a2b3]">{label}</p><p className="mt-1 text-sm font-semibold">{value}</p></div>)}</div><div className="mt-5 rounded-lg border border-[#edf0f2] p-4"><p className="text-sm font-bold">Orders and entitlements</p><div className="mt-3 space-y-2 text-sm"><div className="flex justify-between"><span>Individual event</span><b>{selectedParticipant.event}</b></div><div className="flex justify-between"><span>Package</span><b>{selectedParticipant.pack}</b></div><div className="flex justify-between"><span>Payment</span><b>{selectedParticipant.payment}</b></div><div className="flex justify-between"><span>Registration</span><b>{selectedParticipant.registration}</b></div><div className="flex justify-between"><span>Email response</span><b>{selectedParticipant.emailStatus}</b></div></div></div><div className="mt-5 rounded-lg border border-[#efcaca] bg-[#fffafa] p-4"><p className="text-sm font-bold text-[#b42318]">Superuser correction</p><p className="mt-1 text-xs text-[#667085]">Corrections require a mandatory reason and create an audit record. Ordinary admins cannot bypass payment verification.</p><textarea className="mt-3 min-h-20 w-full rounded-md border border-[#dfe3e8] p-3 text-sm" placeholder="Mandatory correction reason" /></div></div></div>}
    </div>
  );
}
