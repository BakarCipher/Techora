import { requireUser, rolePermissions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const u = await requireUser();
  const grants = await rolePermissions(u.role);
  if (!grants.length) redirect("/account");
  return (
    <AdminShell grants={grants} name={u.name}>
      {children}
    </AdminShell>
  );
}

