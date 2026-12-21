"use client";

import { CalendarDays, Plus, MoreHorizontal } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const events = [
  ["The Cryptic Hunt", "General", "240", "₹299", "Open", "Active"],
  ["AI Ideathon", "Technical", "120", "₹499", "Open", "Active"],
  ["Case Compass", "Management", "80", "₹349", "Closed", "Active"],
  ["Potteriana", "Cultural", "300", "₹249", "Open", "Active"],
  ["Riddle Room", "General", "60", "₹199", "Closed", "Archived"],
];

export default function EventsPage() {
  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#9a814f]">Event catalogue</p><h1 className="mt-1 text-2xl font-bold text-[#101a2f]">Events</h1></div><Button><Plus size={16} />Create event</Button></div>
      <div className="grid gap-4 md:grid-cols-3">{[["18", "Total events"],["14", "Active"],["4", "Closed"]].map((s) => <Card key={s[0]}><CardContent className="flex items-center gap-3 p-5"><div className="grid h-10 w-10 place-items-center rounded-lg bg-[#f7f4ec] text-[#9a814f]"><CalendarDays size={18} /></div><div><p className="text-xs text-[#667085]">{s[1]}</p><p className="text-xl font-bold text-[#101a2f]">{s[0]}</p></div></CardContent></Card>)}</div>
      <Card><CardHeader><CardTitle>Event management</CardTitle></CardHeader><CardContent className="overflow-x-auto p-0"><Table><TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Category</TableHead><TableHead>Capacity</TableHead><TableHead>Price</TableHead><TableHead>Registration</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader><TableBody>{events.map((row) => <TableRow key={row[0]}>{row.map((cell, i) => i === 4 || i === 5 ? <TableCell key={cell}><Badge className={cell === "Open" || cell === "Active" ? "border-[#bde3c7] bg-[#eff8f1] text-[#27743d]" : "border-[#e4e7ec] bg-[#f8f9fb] text-[#667085]"}>{cell}</Badge></TableCell> : <TableCell key={cell} className={i === 0 ? "font-bold text-[#101a2f]" : ""}>{cell}</TableCell>)}<TableCell><Button variant="ghost" size="icon" aria-label={`Actions for ${row[0]}`}><MoreHorizontal size={16} /></Button></TableCell></TableRow>)}</TableBody></Table></CardContent></Card>
    </div>
  );
}
