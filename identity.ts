import { betterAuth } from "better-auth";
import { prismaAdapter } from "@better-auth/prisma-adapter";
import { nextCookies } from "better-auth/next-js";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { hash, compare } from "bcryptjs";
import { db } from "./db";
import { accountCanAuthenticate } from "./account-policy";
if (
  !process.env.SESSION_SECRET ||
  process.env.SESSION_SECRET.length < 32 ||
  process.env.SESSION_SECRET.startsWith("replace-")
)
  throw new Error(
    "Set a unique SESSION_SECRET with at least 32 random characters.",
  );
export const auth = betterAuth({
  secret: process.env.SESSION_SECRET,
  baseURL: process.env.APP_URL || "http://localhost:3000",
  trustedOrigins: [process.env.APP_URL || "http://localhost:3000"],
  database: prismaAdapter(db, { provider: "postgresql", transaction: true }),
  user: {
    additionalFields: {
      role: { type: "string", defaultValue: "ADMIN", input: false },
      active: { type: "boolean", defaultValue: true, input: false },
      status: { type: "string", defaultValue: "ACTIVE", input: false },
      credentialExpiresAt: { type: "date", required: false, input: false },
      demo: { type: "boolean", defaultValue: false, input: false },
      username: { type: "string", required: false, input: false },
      mustChangePassword: {
        type: "boolean",
        defaultValue: false,
        input: false,
      },
    },
  },
  session: {
    modelName: "AuthSession",
    expiresIn: 7 * 86400,
    cookieCache: { enabled: false },
  },
  account: { modelName: "AuthAccount" },
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: 10,
    maxPasswordLength: 72,
    password: {
      hash: async (password) => {
        if (Buffer.byteLength(password) > 72)
          throw new Error("Password must be at most 72 bytes");
        return hash(password, 12);
      },
      verify: async ({ hash: stored, password }) =>
        Buffer.byteLength(password) <= 72 && compare(password, stored),
    },
  },
  databaseHooks: {
    session: {
      create: {
        before: async (session, context) => {
          // Password rotation can create a session inside an auth transaction.
          // Its adapter reuses that connection, including in single-connection local development.
          const user = context
            ? ((await context.context.internalAdapter.findUserById(
                session.userId,
              )) as {
                active: boolean;
                status: string;
                credentialExpiresAt?: Date | null;
              } | null)
            : null;
          if (!user || !accountCanAuthenticate(user))
            throw new APIError("FORBIDDEN", {
              message: "Account unavailable. Contact the store for assistance.",
            });
          return { data: session };
        },
        after: async (session) => {
          await db.user.update({
            where: { id: session.userId },
            data: { lastLoginAt: new Date() },
          });
        },
      },
    },
  },
  hooks: {
    before: createAuthMiddleware(async (context) => {
      if (
        context.path === "/sign-in/email" &&
        typeof context.body?.email === "string"
      ) {
        const user = await db.user.findUnique({
          where: { email: context.body.email.toLowerCase() },
        });
        if (user && !accountCanAuthenticate(user))
          throw new APIError("FORBIDDEN", { message: "Account unavailable" });
      }
    }),
  },
  advanced: {
    defaultCookieAttributes: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    },
  },
  plugins: [nextCookies()],
});
