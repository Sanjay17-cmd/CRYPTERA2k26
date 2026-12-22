"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { LockKeyhole, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type StaffLoginFormProps = {
  role: "ADMIN" | "SUPERUSER";
};

export function StaffLoginForm({ role }: StaffLoginFormProps) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const isSuperuser = role === "SUPERUSER";
  const Icon = isSuperuser ? ShieldCheck : LockKeyhole;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    const form = new FormData(event.currentTarget);

    try {
      const response = await fetch("/api/auth/sign-in/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          email: String(form.get("email")),
          password: String(form.get("password")),
        }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(body?.message || body?.error?.message || "Email or password is incorrect.");
      }

      const destination = isSuperuser ? "/api/su/dashboard" : "/api/admin/dashboard";
      const accessResponse = await fetch(destination, { credentials: "include", cache: "no-store" });
      if (!accessResponse.ok) {
        await fetch("/api/auth/sign-out", { method: "POST", credentials: "include" });
        throw new Error(isSuperuser
          ? "This account does not have Superuser access."
          : "This account does not have Admin access.");
      }
      router.replace(isSuperuser ? "/su" : "/admin");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Sign-in failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#101a2f] px-4">
      <div className={`w-full max-w-sm rounded-xl border ${isSuperuser ? "border-[#c3a267]/30" : "border-white/10"} bg-white p-7 shadow-2xl`}>
        <div className="mb-6 text-center">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-full border border-[#c3a267]/50 bg-[#f7f4ec] text-[#9a814f]">
            <Icon size={20} />
          </div>
          <h1 className="mt-4 text-xl font-bold text-[#101a2f]">{isSuperuser ? "Superuser sign in" : "Admin sign in"}</h1>
          <p className="mt-1 text-sm text-[#667085]">{isSuperuser ? "Restricted system access" : "Cryptera 2K26 Administration"}</p>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label htmlFor="staff-email" className="mb-1.5 block text-xs font-semibold text-[#667085]">Email address</label>
            <Input id="staff-email" name="email" type="email" autoComplete="username" required />
          </div>
          <div>
            <label htmlFor="staff-password" className="mb-1.5 block text-xs font-semibold text-[#667085]">Password</label>
            <Input id="staff-password" name="password" type="password" autoComplete="current-password" required />
          </div>
          {error && <p role="alert" className="rounded-md border border-[#efcaca] bg-[#fffafa] px-3 py-2 text-sm text-[#b42318]">{error}</p>}
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Signing in..." : isSuperuser ? "Authenticate" : "Sign in"}
          </Button>
        </form>
      </div>
    </main>
  );
}
