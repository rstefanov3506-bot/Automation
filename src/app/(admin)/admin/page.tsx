import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin/auth";
import {
  currentMonth,
  dbConfigured,
  lastMonths,
  monthSummary,
  recentEntries,
  type LogEntry,
  type Row,
} from "@/lib/admin/db";
import { logout } from "./actions";

// /admin - Noxlytics' own view of the run log (v1, Rumen only). Read-only:
// numbers come from the same query as the n8n monthly report email.

const MONTH_NAMES = [
  "Януари", "Февруари", "Март", "Април", "Май", "Юни",
  "Юли", "Август", "Септември", "Октомври", "Ноември", "Декември",
];

function monthLabel(m: string) {
  const [y, mm] = m.split("-").map(Number);
  return `${MONTH_NAMES[mm - 1]} ${y}`;
}

function hours(minutes: number) {
  const h = minutes / 60;
  return h >= 10 ? Math.round(h).toString() : h.toFixed(1).replace(".", ",");
}

type SP = Promise<{ m?: string | string[] }>;

export default function AdminPage({ searchParams }: { searchParams: SP }) {
  return (
    <Suspense fallback={<p className="p-8 text-muted">Зареждане...</p>}>
      <Dashboard searchParams={searchParams} />
    </Suspense>
  );
}

async function Dashboard({ searchParams }: { searchParams: SP }) {
  if (!(await isAdmin())) redirect("/admin/login");

  const sp = await searchParams;
  const months = lastMonths(6);
  const raw = typeof sp.m === "string" ? sp.m : currentMonth();
  const month = months.includes(raw) ? raw : currentMonth();

  let rows: Row[] = [];
  let recent: LogEntry[] = [];
  let error: string | null = null;
  if (!dbConfigured()) {
    error = "Няма връзка с базата: NEON_READER_URL не е зададен в Hostinger env.";
  } else {
    try {
      [rows, recent] = await Promise.all([monthSummary(month), recentEntries(25)]);
    } catch (e) {
      console.error("[admin] db error", e);
      error = "Базата не отговаря. Опитай пак след малко.";
    }
  }

  const total = rows.reduce(
    (a, r) => ({
      runs: a.runs + r.ok_runs,
      items: a.items + r.items,
      errors: a.errors + r.errors,
      minutes: a.minutes + r.minutes,
    }),
    { runs: 0, items: 0, errors: 0, minutes: 0 },
  );

  const byClient = new Map<string, { name: string; rows: Row[] }>();
  for (const r of rows) {
    const c = byClient.get(r.client_id) ?? { name: r.client_name, rows: [] };
    c.rows.push(r);
    byClient.set(r.client_id, c);
  }

  return (
    <main className="mx-auto max-w-6xl px-5 py-8 sm:px-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="label-mono text-muted">noxlytics / табло</p>
          <h1 className="mt-1 font-display text-3xl font-semibold">{monthLabel(month)}</h1>
        </div>
        <form action={logout}>
          <button className="rounded-full border border-border px-4 py-2 text-sm text-muted hover:text-foreground">
            Изход
          </button>
        </form>
      </header>

      <nav aria-label="Месец" className="mt-6 flex flex-wrap gap-2">
        {months.map((m) => (
          <Link
            key={m}
            href={m === currentMonth() ? "/admin" : `/admin?m=${m}`}
            aria-current={m === month ? "page" : undefined}
            className={`rounded-full border px-3 py-1.5 text-sm ${
              m === month
                ? "border-accent bg-accent text-accent-contrast"
                : "border-border text-muted hover:text-foreground"
            }`}
          >
            {monthLabel(m)}
          </Link>
        ))}
      </nav>

      {error ? (
        <p role="alert" className="mt-8 rounded-2xl border border-border bg-surface p-6 text-accent">
          {error}
        </p>
      ) : (
        <>
          <section aria-label="Обобщение" className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Stat label="Успешни изпълнения" value={total.runs} />
            <Stat label="Обработени (статии, запитвания)" value={total.items} />
            <Stat label="Грешки" value={total.errors} warn={total.errors > 0} />
            <Stat label="Спестени часове" value={hours(total.minutes)} />
          </section>

          <section className="mt-10">
            <h2 className="font-display text-xl font-semibold">По клиент</h2>
            {byClient.size === 0 ? (
              <p className="mt-3 text-muted">Няма записи за този месец.</p>
            ) : (
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {[...byClient].map(([id, c]) => {
                  const mins = c.rows.reduce((a, r) => a + r.minutes, 0);
                  return (
                    <article key={id} className="edge-light rounded-2xl border border-border bg-surface p-5">
                      <div className="flex items-baseline justify-between gap-3">
                        <h3 className="font-semibold">{c.name}</h3>
                        <span className="label-mono text-muted">{id}</span>
                      </div>
                      <table className="mt-3 w-full text-sm">
                        <thead className="text-left text-muted">
                          <tr>
                            <th className="py-1 font-normal">Вид</th>
                            <th className="py-1 text-right font-normal">ОК</th>
                            <th className="py-1 text-right font-normal">Бр.</th>
                            <th className="py-1 text-right font-normal">Грешки</th>
                            <th className="py-1 text-right font-normal">Часове</th>
                          </tr>
                        </thead>
                        <tbody>
                          {c.rows.map((r) => (
                            <tr key={r.automation} className="border-t border-border">
                              <td className="py-1.5">{r.label}</td>
                              <td className="py-1.5 text-right">{r.ok_runs}</td>
                              <td className="py-1.5 text-right">{r.items}</td>
                              <td className={`py-1.5 text-right ${r.errors ? "text-accent" : ""}`}>{r.errors}</td>
                              <td className="py-1.5 text-right">{hours(r.minutes)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <p className="mt-3 text-sm text-muted">Спестени общо: {hours(mins)} ч.</p>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <section className="mt-10">
            <h2 className="font-display text-xl font-semibold">Последни записи</h2>
            <div className="mt-4 overflow-x-auto rounded-2xl border border-border bg-surface">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="text-left text-muted">
                  <tr>
                    <th className="px-4 py-2 font-normal">Кога</th>
                    <th className="px-4 py-2 font-normal">Клиент</th>
                    <th className="px-4 py-2 font-normal">Вид</th>
                    <th className="px-4 py-2 font-normal">Поток</th>
                    <th className="px-4 py-2 font-normal">Статус</th>
                    <th className="px-4 py-2 text-right font-normal">Бр.</th>
                    <th className="px-4 py-2 font-normal">Бележка</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((e, i) => (
                    <tr key={i} className="border-t border-border align-top">
                      <td className="whitespace-nowrap px-4 py-2 font-mono text-xs">{e.at}</td>
                      <td className="px-4 py-2 font-mono text-xs">{e.client_id}</td>
                      <td className="px-4 py-2">{e.automation}</td>
                      <td className="px-4 py-2 text-muted">{e.workflow}</td>
                      <td className={`px-4 py-2 font-mono text-xs ${e.status === "error" ? "text-accent" : ""}`}>
                        {e.status}
                      </td>
                      <td className="px-4 py-2 text-right">{e.items}</td>
                      <td className="px-4 py-2 text-muted">{e.note ?? ""}</td>
                    </tr>
                  ))}
                  {recent.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-4 text-muted">
                        Дневникът е празен.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs text-muted">
              Часовете са по София. Спестеното време се смята от нормите в automation_types.
            </p>
          </section>
        </>
      )}
    </main>
  );
}

function Stat({ label, value, warn }: { label: string; value: number | string; warn?: boolean }) {
  return (
    <div className="edge-light rounded-2xl border border-border bg-surface p-5">
      <p className="text-sm text-muted">{label}</p>
      <p className={`mt-2 text-3xl font-bold ${warn ? "text-accent" : ""}`}>{value}</p>
    </div>
  );
}
