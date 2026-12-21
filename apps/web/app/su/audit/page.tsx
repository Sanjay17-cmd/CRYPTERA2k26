"use client";

import { Filter } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const logs = [
  ["Arjun Menon", "QR_REPLACED", "QR account: main-registration", "Version 3 → 4", "Today, 10:42"],
  ["Arjun Menon", "REGISTRATION_CLOSED", "Global registration", "Emergency closure", "Today, 09:18"],
  ["Meera Iyer", "STAFF_PERMISSION_CHANGED", "Staff: Aarav Singh", "Added Reports", "Yesterday"],
  ["System Superuser", "PASSWORD_CHANGED", "Payment verification", "Password rotated", "18 Jan"],
];

export default function AuditPage() {
  return (
    <div className="space-y-5"><div className="flex items-end justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#9a814f]">Complete history</p><h1 className="mt-1 text-2xl font-bold text-[#101a2f]">Audit history</h1></div><Button variant="outline"><Filter size={16} />Filter audit</Button></div>
      <Card><CardHeader><CardTitle>All staff activities</CardTitle></CardHeader><CardContent className="overflow-x-auto p-0"><Table><TableHeader><TableRow><TableHead>Staff</TableHead><TableHead>Action</TableHead><TableHead>Target</TableHead><TableHead>Details</TableHead><TableHead>Date</TableHead></TableRow></TableHeader><TableBody>{logs.map((row) => <TableRow key={row[1]}>{row.map((cell, i) => <TableCell key={cell} className={i === 0 ? "font-bold text-[#101a2f]" : i === 1 ? "font-mono text-xs" : ""}>{cell}</TableCell>)}</TableRow>)}</TableBody></Table></CardContent></Card>
    </div>
  );
}
