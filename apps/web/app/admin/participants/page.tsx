"use client";

import { Download, Search, SlidersHorizontal } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const participants = [
  ["CRY26-000184", "Ananya Krishnan", "ananya@psg.edu", "PSG College", "B.E.", "CSE", "III", "Active"],
  ["CRY26-000183", "Rahul Menon", "rahul@iitm.ac.in", "IIT Madras", "B.Tech", "ECE", "II", "Active"],
  ["CRY26-000182", "Sana Farooq", "sana@crescent.edu", "Crescent University", "B.Sc", "Design", "III", "Inactive"],
  ["CRY26-000181", "Dev Patel", "dev@ssn.edu.in", "SSN College", "B.E.", "IT", "IV", "Active"],
  ["CRY26-000180", "Ishita Bose", "ishita@jain.ac.in", "Jain University", "MBA", "Business", "I", "Active"],
];

export default function ParticipantsPage() {
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#9a814f]">Participant records</p><h1 className="mt-1 text-2xl font-bold text-[#101a2f]">Participants</h1></div>
        <Button variant="outline"><Download size={16} />Export CSV</Button>
      </div>
      <Card>
        <CardContent className="p-4">
          <div className="grid gap-3 lg:grid-cols-[1fr_repeat(4,160px)_40px]">
            <div className="relative"><Search className="absolute left-3 top-3 text-[#98a2b3]" size={16} /><Input className="pl-9" placeholder="Search Cryptera ID, name or email" /></div>
            {["Institution", "Degree", "Department", "Year"].map((label) => <select key={label} className="h-10 rounded-md border border-[#dfe3e8] bg-white px-3 text-sm text-[#667085]"><option>{label}</option></select>)}
            <Button variant="outline" size="icon" aria-label="More filters"><SlidersHorizontal size={16} /></Button>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex-row items-center justify-between"><CardTitle>All participants</CardTitle><span className="text-xs text-[#98a2b3]">1,248 records</span></CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <Table><TableHeader><TableRow><TableHead>ID</TableHead><TableHead>Name</TableHead><TableHead>Email</TableHead><TableHead>Institution</TableHead><TableHead>Degree</TableHead><TableHead>Department</TableHead><TableHead>Year</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
            <TableBody>{participants.map((row) => <TableRow key={row[0]}><TableCell className="font-bold text-[#101a2f]">{row[0]}</TableCell>{row.slice(1, 7).map((cell) => <TableCell key={cell}>{cell}</TableCell>)}<TableCell><Badge className={row[7] === "Active" ? "border-[#bde3c7] bg-[#eff8f1] text-[#27743d]" : "border-[#e4e7ec] bg-[#f8f9fb] text-[#667085]"}>{row[7]}</Badge></TableCell></TableRow>)}</TableBody>
          </Table>
        </CardContent>
      </Card>
      <div className="flex items-center justify-between text-sm"><span className="text-[#667085]">Showing 1–5 of 1,248</span><div className="flex gap-2"><Button variant="outline" size="sm" disabled>Previous</Button><Button variant="outline" size="sm">Next</Button></div></div>
    </div>
  );
}
