import { DashboardShell } from "@/components/dashboard-shell";

export default function SuperuserLayout({ children }: { children: React.ReactNode }) {
  return <DashboardShell variant="su" title="Superuser">{children}</DashboardShell>;
}
