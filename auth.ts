import "server-only";
import { headers } from "next/headers";
import { auth } from "./identity";
import { db } from "./db";
import { redirect } from "next/navigation";
import { permissionAliases, navigationGrants } from "./permissions";
import { accountCanAuthenticate } from "./account-policy";
export { defaultRoleGrants as permissions } from "./permissions";
export async function currentUser() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const u = await db.user.findUnique({ where: { id: session.user.id } });
  return u && accountCanAuthenticate(u) ? u : null;
}
export async function rolePermissions(role: string) {
  return navigationGrants(
    (await db.rolePermission.findMany({ where: { roleCode: role } })).map(
      (p) => p.permissionCode,
    ),
  );
}
export async function hasPermission(role: string, permission: string) {
  return !!(await db.rolePermission.findUnique({
    where: {
      roleCode_permissionCode: {
        roleCode: role,
        permissionCode: permissionAliases[permission] ?? permission,
      },
    },
  }));
}
export async function requireUser() {
  const user = await currentUser();
  if (!user) redirect("/account?login=1");
  if (user.mustChangePassword) redirect("/account/change-password");
  return user;
}
export async function authorize(permission: string) {
  const u = await requireUser();
  if (!(await hasPermission(u.role, permission)))
    throw new Error("You do not have permission to perform this action.");
  return u;
}
export async function rateLimit(key: string, limit = 10) {
  const now = new Date();
  const row = await db.rateLimit.upsert({
    where: { key },
    create: { key, count: 1, resetAt: new Date(Date.now() + 900000) },
    update: { count: { increment: 1 } },
  });
  if (row.resetAt < now) {
    await db.rateLimit.update({
      where: { key },
      data: { count: 1, resetAt: new Date(Date.now() + 900000) },
    });
    return;
  }
  if (row.count > limit)
    throw new Error("Too many attempts. Please try again in 15 minutes.");
}
