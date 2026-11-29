"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  SESSION_COOKIE,
  adminConfigured,
  clearFails,
  isLocked,
  newSessionValue,
  passwordMatches,
  recordFail,
  totpMatches,
} from "@/lib/admin/auth";

export type LoginState = { error?: string };

async function clientIp(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "unknown").trim();
}

export async function login(_prev: LoginState, form: FormData): Promise<LoginState> {
  if (!adminConfigured()) return { error: "Входът не е настроен (липсват ключове в env)." };
  const ip = await clientIp();
  if (isLocked(ip)) return { error: "Твърде много грешни опити. Опитай пак след 15 минути." };

  const password = String(form.get("password") ?? "");
  const code = String(form.get("code") ?? "").replace(/\s/g, "");
  // Both checks always run, so timing doesn't reveal which one failed.
  const okPassword = passwordMatches(password);
  const okCode = okPassword && totpMatches(code);
  if (!okPassword || !okCode) {
    recordFail(ip);
    await new Promise((r) => setTimeout(r, 600));
    return { error: "Грешна парола или код." };
  }

  clearFails(ip);
  const { value, maxAge } = newSessionValue();
  (await cookies()).set(SESSION_COOKIE, value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/admin",
    maxAge,
  });
  redirect("/admin");
}

export async function logout() {
  (await cookies()).delete({ name: SESSION_COOKIE, path: "/admin" });
  redirect("/admin/login");
}
