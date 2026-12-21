"use client";

import { Plus, MoreHorizontal } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const staff = [
  ["Arjun Menon", "arjun@cryptera.in", "Admin", "All sections", "Today, 10:42 AM", "Active"],
  ["Meera Iyer", "meera@cryptera.in", "Viewer", "Participants, Reports", "Yesterday", "Active"],
  ["Aarav Singh", "aarav@cryptera.in", "Admin", "Events, Packages", "Yesterday", "Active"],
  ["Nikhil Rao", "nikhil@cryptera.in", "Viewer", "Reports", "4 days ago", "Inactive"],
];

export default function StaffPage() {
  return (
    <div className="space-y-5"><div className="flex items-end justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#9a814f]">Access management</p><h1 className="mt-1 text-2xl font-bold text-[#101a2f]">Staff</h1></div><Button><Plus size={16} />Create admin</Button></div>
      <Card><CardHeader><CardTitle>Staff accounts</CardTitle></CardHeader><CardContent className="overflow-x-auto p-0"><Table><TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Email</TableHead><TableHead>Role</TableHead><TableHead>Permissions</TableHead><TableHead>Last activity</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader><TableBody>{staff.map((row) => <TableRow key={row[0]}><TableCell className="font-bold text-[#101a2f]">{row[0]}</TableCell>{row.slice(1, 5).map((cell) => <TableCell key={cell}>{cell}</TableCell>)}<TableCell><Badge className={row[5] === "Active" ? "border-[#bde3c7] bg-[#eff8f1] text-[#27743d]" : "border-[#e4e7ec] bg-[#f8f9fb] text-[#667085]"}>{row[5]}</Badge></TableCell><TableCell><Button variant="ghost" size="icon"><MoreHorizontal size={16} /></Button></TableCell></TableRow>)}</TableBody></Table></CardContent></Card>
    </div>
  );
}
