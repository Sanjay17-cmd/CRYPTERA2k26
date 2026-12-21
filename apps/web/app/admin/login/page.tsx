import { LockKeyhole } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export default function AdminLogin() {
  return (
    <main className="grid min-h-screen place-items-center bg-[#101a2f] px-4">
      <div className="w-full max-w-sm rounded-xl border border-white/10 bg-white p-7 shadow-2xl">
        <div className="mb-6 text-center"><div className="mx-auto grid h-12 w-12 place-items-center rounded-full border border-[#c3a267]/50 bg-[#f7f4ec] text-[#9a814f]"><LockKeyhole size={20} /></div><h1 className="mt-4 text-xl font-bold text-[#101a2f]">Admin sign in</h1><p className="mt-1 text-sm text-[#667085]">Cryptera 2K26 Administration</p></div>
        <form className="space-y-4"><div><label className="mb-1.5 block text-xs font-semibold text-[#667085]">Email address</label><Input type="email" placeholder="admin@cryptera.in" /></div><div><label className="mb-1.5 block text-xs font-semibold text-[#667085]">Password</label><Input type="password" placeholder="Enter password" /></div><Button className="w-full">Sign in</Button></form>
      </div>
    </main>
  );
}
