import Link from "next/link";
import { authorize } from "@/lib/auth";
export default async function Users() {
  const admin = await authorize("users.view");
  return (
    <>
      <p className="eyebrow blue">ACCOUNT ACCESS</p>
      <h1>Administrator</h1>
      <section className="panel">
        <h2>{admin.name}</h2>
        <p>{admin.username ?? admin.email}</p>
        <p>Super Admin · Active · Full administrative access</p>
        <Link className="button outline" href="/account">
          Account settings
        </Link>
      </section>
    </>
  );
}
