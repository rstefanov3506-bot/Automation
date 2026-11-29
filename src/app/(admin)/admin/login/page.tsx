import { Suspense } from "react";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin/auth";
import LoginForm from "./LoginForm";

async function AlreadyIn() {
  if (await isAdmin()) redirect("/admin");
  return null;
}

export default function AdminLoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <Suspense fallback={null}>
        <AlreadyIn />
      </Suspense>
      <div className="edge-light w-full max-w-sm rounded-2xl border border-border bg-surface p-8">
        <p className="label-mono text-muted">noxlytics</p>
        <h1 className="mt-2 mb-6 font-display text-2xl font-semibold">Вход в таблото</h1>
        <LoginForm />
      </div>
    </main>
  );
}
