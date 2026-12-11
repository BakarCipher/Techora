import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { mkdir } from "node:fs/promises";
// The development socket wrapper may reject its exclusive connection lock
// after a browser/test client resets a socket. That is a disconnected client,
// not a PostgreSQL engine failure; let subsequent clients reconnect.
process.on("unhandledRejection", (reason) => {
  const code =
    reason && typeof reason === "object" && "code" in reason
      ? reason.code
      : undefined;
  if (code === "ECONNRESET" || code === "EPIPE") {
    console.warn(
      "A local database client disconnected; accepting new connections.",
    );
    return;
  }
  throw reason;
});
await mkdir(".local", { recursive: true });
const db = await PGlite.create("./.local/postgres");
const server = new PGLiteSocketServer({ db, host: "127.0.0.1", port: 5433 });
await server.start();
console.log(
  "Local PostgreSQL ready on 127.0.0.1:5433 (development only, single connection).",
);
process.on("SIGINT", async () => {
  await server.stop();
  await db.close();
  process.exit(0);
});
