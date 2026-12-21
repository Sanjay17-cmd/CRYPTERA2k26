"use client";

import { Filter } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const logs = [
  ["Aarav Singh", "EVENT_UPDATED", "AI Ideathon", "Capacity: 100 → 120", "21 Jan, 10:42 AM"],
  ["Meera Iyer", "PARTICIPANTS_EXPORTED", "Participant export", "CSV, 1,248 rows", "21 Jan, 10:16 AM"],
  ["Arjun Menon", "QR_REPLACED", "Main QR account", "Version 3 → 4", "20 Jan, 4:32 PM"],
  ["Nikhil Rao", "PACKAGE_CREATED", "Wizards' Pass", "Version 1", "20 Jan, 2:10 PM"],
];

export default function ActivityPage() {
  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#9a814f]">Audit trail</p><h1 className="mt-1 text-2xl font-bold text-[#101a2f]">Activity</h1></div><Button variant="outline"><Filter size={16} />Filters</Button></div>
      <Card><CardHeader><CardTitle>Recent changes</CardTitle></CardHeader><CardContent className="overflow-x-auto p-0"><Table><TableHeader><TableRow><TableHead>Staff member</TableHead><TableHead>Action</TableHead><TableHead>Target record</TableHead><TableHead>Details</TableHead><TableHead>Timestamp</TableHead></TableRow></TableHeader><TableBody>{logs.map((row) => <TableRow key={row[1]}>{row.map((cell, i) => <TableCell key={cell} className={i === 0 ? "font-bold text-[#101a2f]" : i === 1 ? "font-mono text-xs" : ""}>{cell}</TableCell>)}</TableRow>)}</TableBody></Table></CardContent></Card>
    </div>
  );
}
