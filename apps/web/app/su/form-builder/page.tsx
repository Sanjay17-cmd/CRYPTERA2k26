"use client";

import { GripVertical, Plus, Save, Trash2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import type { RegistrationFormField } from "@cryptera/contracts";

const fields: RegistrationFormField[] = [
  { fieldKey: "tshirt_size", label: "T-shirt size", fieldType: "SELECT", required: true, active: true, options: ["S", "M", "L", "XL"], displayOrder: 1, validationRules: {} },
  { fieldKey: "dietary_preference", label: "Dietary preference", fieldType: "SELECT", required: false, active: true, options: ["Vegetarian", "Non-vegetarian", "Vegan"], displayOrder: 2, validationRules: {} },
  { fieldKey: "accessibility_needs", label: "Accessibility needs", fieldType: "TEXTAREA", required: false, active: true, displayOrder: 3, validationRules: {} },
];

export default function FormBuilderPage() {
  return (
    <div className="space-y-5"><div className="flex items-end justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#9a814f]">Registration form</p><h1 className="mt-1 text-2xl font-bold text-[#101a2f]">Form builder</h1></div><div className="flex gap-2"><Button variant="outline"><Plus size={16} />Add field</Button><Button><Save size={16} />Publish version</Button></div></div>
      <Card><CardHeader className="flex-row items-center justify-between"><CardTitle>Custom fields</CardTitle><Badge className="border-[#e4e7ec] bg-[#f8f9fb] text-[#667085]">Draft v4</Badge></CardHeader><CardContent className="space-y-3">{fields.map((field) => <div key={field.fieldKey} className="flex flex-col gap-3 rounded-lg border border-[#e6e9ed] p-4 sm:flex-row sm:items-center"><GripVertical className="hidden text-[#98a2b3] sm:block" size={18} /><div className="flex-1"><p className="text-sm font-bold text-[#101a2f]">{field.label}</p><p className="mt-1 font-mono text-[11px] text-[#98a2b3]">{field.fieldKey}</p></div><Badge className="w-fit border-[#e4e7ec] bg-[#f8f9fb] text-[#667085]">{field.fieldType}</Badge><Badge className={field.required ? "border-[#eadfbe] bg-[#f7f4ec] text-[#856a35]" : "border-[#e4e7ec] bg-[#f8f9fb] text-[#667085]"}>{field.required ? "Required" : "Optional"}</Badge><Button variant="ghost" size="icon" aria-label={`Delete ${field.label}`}><Trash2 size={16} /></Button></div>)}</CardContent></Card>
      <Card><CardHeader><CardTitle>Add a field</CardTitle></CardHeader><CardContent className="grid gap-4 sm:grid-cols-3"><div><label className="mb-1.5 block text-xs font-semibold text-[#667085]">Label</label><Input placeholder="Field label" /></div><div><label className="mb-1.5 block text-xs font-semibold text-[#667085]">Field key</label><Input placeholder="field_key" /></div><div><label className="mb-1.5 block text-xs font-semibold text-[#667085]">Type</label><select className="h-10 w-full rounded-md border border-[#dfe3e8] px-3 text-sm"><option>TEXT</option><option>TEXTAREA</option><option>NUMBER</option><option>SELECT</option><option>CHECKBOX</option></select></div></CardContent></Card>
    </div>
  );
}
