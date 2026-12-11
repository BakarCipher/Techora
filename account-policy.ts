import { z } from "zod";
export const accountStatuses = [
  "ACTIVE",
  "BLOCKED",
  "SUSPENDED",
  "PENDING",
] as const;
export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(
    /^[a-z][a-z0-9_]{2,31}$/,
    "Use 3–32 lowercase letters, digits or underscores, starting with a letter.",
  );
export const temporaryPasswordSchema = z
  .string()
  .min(12)
  .max(72)
  .refine((v) => Buffer.byteLength(v) <= 72, "Password exceeds 72 bytes.");
export function accountCanAuthenticate(
  user: { active: boolean; status: string; credentialExpiresAt?: Date | null },
  now = new Date(),
) {
  return (
    user.active &&
    user.status === "ACTIVE" &&
    (!user.credentialExpiresAt || user.credentialExpiresAt > now)
  );
}
export function assertManageable(
  actor: { id: string; role: string },
  target: { id: string; role: string },
) {
  if (actor.role !== "ADMIN")
    throw new Error("Only a Super Admin can manage accounts.");
  if (actor.id === target.id)
    throw new Error(
      "You cannot change your own access. Ask another Super Admin.",
    );
}
