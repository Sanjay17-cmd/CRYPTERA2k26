"use client";

import { Eye, LogOut } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export default function ProfilePage() {
  return (
    <div className="space-y-5">
      <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#9a814f]">Account</p><h1 className="mt-1 text-2xl font-bold text-[#101a2f]">My profile</h1></div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Personal information</CardTitle></CardHeader><CardContent className="space-y-4"><div className="grid grid-cols-[80px_1fr] items-center gap-3"><div className="grid h-16 w-16 place-items-center rounded-full bg-[#101a2f] text-lg font-bold text-[#c3a267]">AM</div><div><p className="font-bold text-[#101a2f]">Arjun Menon</p><p className="text-sm text-[#667085]">Administrator</p></div></div><div><label className="mb-1.5 block text-xs font-semibold text-[#667085]">Email</label><Input value="arjun@cryptera.in" readOnly /></div><div><label className="mb-1.5 block text-xs font-semibold text-[#667085]">Role</label><Input value="ADMIN" readOnly /></div></CardContent></Card>
        <Card><CardHeader><CardTitle>Change password</CardTitle></CardHeader><CardContent className="space-y-4"><div><label className="mb-1.5 block text-xs font-semibold text-[#667085]">Current password</label><div className="relative"><Input type="password" /><Eye className="absolute right-3 top-3 text-[#98a2b3]" size={16} /></div></div><div><label className="mb-1.5 block text-xs font-semibold text-[#667085]">New password</label><Input type="password" /></div><div><label className="mb-1.5 block text-xs font-semibold text-[#667085]">Confirm new password</label><Input type="password" /></div><Button className="w-full">Update password</Button></CardContent></Card>
      </div>
      <Card className="border-[#efdddd]"><CardContent className="flex items-center justify-between p-5"><div><p className="text-sm font-bold text-[#101a2f]">End this session</p><p className="text-xs text-[#667085]">Sign out of Cryptera on this device.</p></div><Button variant="danger"><LogOut size={16} />Logout</Button></CardContent></Card>
    </div>
  );
}
