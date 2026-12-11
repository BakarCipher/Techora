import { currentUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import { ActionForm, Field } from "@/components/forms";
import { changePassword } from "@/app/actions";
import { ShieldCheck, LockKeyhole } from "lucide-react";
export default async function ChangePassword() {
  const u = await currentUser();
  if (!u) redirect("/account");
  return (
    <div className="auth-wrap section">
      <div className="auth-emblem">
        <ShieldCheck size={28} />
      </div>
      <p className="eyebrow blue">SECURE YOUR ACCOUNT</p>
      <h1>
        {u.mustChangePassword
          ? "Make this account yours."
          : "A fresh layer of security."}
      </h1>
      <p className="muted">
        {u.mustChangePassword
          ? "Change your initial password before accessing store management."
          : "Choose a unique password you have not used elsewhere."}
      </p>
      <ActionForm
        action={changePassword}
        label="Update password and continue"
        className="panel"
      >
        <Field
          label="Current password"
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          required
          maxLength={72}
        />
        <Field
          label="New password"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          minLength={12}
          maxLength={72}
          required
        />
        <Field
          label="Confirm new password"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          minLength={12}
          maxLength={72}
          required
        />
        <p className="security-note">
          <LockKeyhole size={15} /> Use at least 12 characters. Your other
          sessions will be signed out.
        </p>
      </ActionForm>
    </div>
  );
}
