import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins";
import { db, type Db } from "@/db/client";
import * as schema from "@/db/schema";
import { sendVerificationEmail } from "./email";

export async function recordSignupFingerprint(db: Db, userId: string, ip: string, userAgent: string) {
  await db.insert(schema.signupFingerprint).values({ userId, ip, userAgent });
}

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: { enabled: true, requireEmailVerification: true, minPasswordLength: 10 },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: ({ user, url }) => sendVerificationEmail({ to: user.email, url }),
  },
  plugins: [admin(), nextCookies()],
  rateLimit: {
    enabled: true,
    storage: "database",
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 3600, max: 5 },
    },
  },
  advanced: { useSecureCookies: process.env.NODE_ENV === "production" },
  hooks: {
    after: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/sign-up/email") return;
      const returned = ctx.context.returned as { user?: { id: string } } | undefined;
      const userId = returned?.user?.id;
      // Duplicate-email signups return a synthetic user that was never stored.
      if (!userId || !(await ctx.context.internalAdapter.findUserById(userId))) return;
      const ip = ctx.headers?.get("x-forwarded-for")?.split(",")[0].trim() ?? "";
      await recordSignupFingerprint(db, userId, ip, ctx.headers?.get("user-agent") ?? "");
    }),
  },
});
