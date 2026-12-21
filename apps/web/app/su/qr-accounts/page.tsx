"use client";

import { History, Plus, Replace } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { QrAccount } from "@cryptera/contracts";

const accounts: QrAccount[] = [
  { accountId: "main-registration", displayLabel: "Main registration", upiId: "cryptera@okaxis", accountHolderLabel: "Cryptera 2K26", active: true },
  { accountId: "cultural-events", displayLabel: "Cultural events", upiId: "cultural@okhdfc", accountHolderLabel: "Cultural Committee", active: true },
];

export default function QrAccountsPage() {
  return (
    <div className="space-y-5"><div className="flex items-end justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#9a814f]">Payment destinations</p><h1 className="mt-1 text-2xl font-bold text-[#101a2f]">QR accounts</h1></div><Button><Plus size={16} />Add QR account</Button></div>
      <div className="grid gap-5 lg:grid-cols-2">{accounts.map((account) => <Card key={account.accountId}><CardHeader className="flex-row items-start justify-between"><div><CardTitle>{account.displayLabel}</CardTitle><p className="mt-1 text-xs text-[#98a2b3]">{account.accountId}</p></div><Badge className="border-[#bde3c7] bg-[#eff8f1] text-[#27743d]">{account.active ? "Enabled" : "Disabled"}</Badge></CardHeader><CardContent><div className="grid gap-4 sm:grid-cols-[120px_1fr]"><div className="grid aspect-square place-items-center rounded-lg bg-[#101a2f] text-center text-[10px] font-bold text-white">QR<br />PREVIEW</div><div className="space-y-3 text-sm"><div><p className="text-xs text-[#98a2b3]">UPI ID</p><p className="font-semibold">{account.upiId}</p></div><div><p className="text-xs text-[#98a2b3]">Account holder</p><p className="font-semibold">{account.accountHolderLabel}</p></div><div className="flex gap-2"><Button variant="outline" size="sm"><History size={14} />History</Button><Button variant="outline" size="sm"><Replace size={14} />Replace</Button></div></div></div></CardContent></Card>)}</div>
    </div>
  );
}
