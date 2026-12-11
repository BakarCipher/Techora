import Link from "next/link";
import { Prisma } from "@prisma/client";
import { authorize } from "@/lib/auth";
import { db } from "@/lib/db";
import { QueryForm } from "@/components/query-form";
const accountDate = (date: Date) =>
  date.toLocaleString("en-PK", { timeZone: "Asia/Karachi" });
function date(value: string | undefined, end = false) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const d = new Date(value + (end ? "T23:59:59.999+05:00" : "T00:00:00+05:00"));
  return Number.isFinite(d.getTime()) ? d : undefined;
}
export default async function Audit({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  await authorize("audit.view");
  const q = await searchParams,
    from = date(q.from),
    to = date(q.to, true);
  const where: Prisma.AuditLogWhereInput = {
    ...(q.actor ? { actorId: q.actor.slice(0, 100) } : {}),
    ...(q.action
      ? { action: { contains: q.action.slice(0, 100), mode: "insensitive" } }
      : {}),
    ...(q.target
      ? {
          OR: [
            { entityId: q.target.slice(0, 100) },
            { actorId: q.target.slice(0, 100) },
          ],
        }
      : {}),
    ...(q.resource ? { resource: q.resource.slice(0, 50) } : {}),
    ...(from || to
      ? {
          createdAt: {
            ...(from ? { gte: from } : {}),
            ...(to ? { lte: to } : {}),
          },
        }
      : {}),
  };
  const count = await db.auditLog.count({ where }),
    pages = Math.max(1, Math.ceil(count / 25)),
    page = Math.min(pages, Math.max(1, Math.floor(Number(q.page) || 1)));
  const logs = await db.auditLog.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * 25,
    take: 25,
  });
  const actors = await db.user.findMany({
      where: { id: { in: [...new Set(logs.map((l) => l.actorId))] } },
      select: { id: true, name: true },
    }),
    names = new Map(actors.map((a) => [a.id, a.name]));
  const href = (p: number) =>
    "?" + new URLSearchParams({ ...q, page: String(p) });
  return (
    <>
      <p className="eyebrow blue">ACCOUNTABILITY, BUILT IN</p>
      <h1>Admin activity logs.</h1>
      <p className="muted">
        Administrative changes, their actors and targets. Credentials and
        session tokens are never included.
      </p>
      <QueryForm className="toolbar management-filters">
        <label>
          Actor ID
          <input name="actor" defaultValue={q.actor} />
        </label>
        <label>
          Action
          <input
            name="action"
            defaultValue={q.action}
            placeholder="e.g. user.blocked"
          />
        </label>
        <label>
          Resource
          <input
            name="resource"
            defaultValue={q.resource}
            placeholder="e.g. user"
          />
        </label>
        <label>
          Target or user ID
          <input name="target" defaultValue={q.target} />
        </label>
        <label>
          From
          <input type="date" name="from" defaultValue={q.from} />
        </label>
        <label>
          To
          <input type="date" name="to" defaultValue={q.to} />
        </label>
        <button className="button outline">Filter logs</button>
        <Link className="text-link" href="/admin/audit">
          Clear
        </Link>
      </QueryForm>
      <p className="muted">
        {count} matching entries · Page {page} of {pages}
      </p>
      <div className="table-wrap management-table">
        <table>
          <thead>
            <tr>
              {[
                "Time (Pakistan)",
                "Actor",
                "Action",
                "Resource & target",
                "Change details",
              ].map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {logs.map((log) => (
              <tr key={log.id}>
                <td>{accountDate(log.createdAt)}</td>
                <td>
                  {names.get(log.actorId) ?? "System / archived actor"}
                  <small className="user-id">{log.actorId}</small>
                </td>
                <td>
                  <strong>{log.action}</strong>
                </td>
                <td>
                  {log.resource === "legacy"
                    ? log.action.split(".")[0]
                    : log.resource}
                  <small className="user-id">{log.entityId}</small>
                </td>
                <td>
                  <details>
                    <summary>View details</summary>
                    <pre className="audit-details">
                      {JSON.stringify(log.details, null, 2)}
                    </pre>
                  </details>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!logs.length && <p className="empty">No matching audit entries.</p>}
      </div>
      <nav className="management-pagination" aria-label="Audit pagination">
        {page > 1 ? (
          <Link className="button outline small" href={href(page - 1)}>
            Previous
          </Link>
        ) : (
          <span />
        )}
        <span>
          {page} / {pages}
        </span>
        {page < pages ? (
          <Link className="button outline small" href={href(page + 1)}>
            Next
          </Link>
        ) : (
          <span />
        )}
      </nav>
    </>
  );
}
