import "server-only";
import postgres from "postgres";

// Read-only access to the Neon run log (project "Noxlytics", db neondb).
// NEON_READER_URL = connection string of role `site_reader`, which only has
// SELECT on run_log, clients, automation_types. The site never writes here;
// n8n writes through its own `n8n_logger` role.

let sql: postgres.Sql | null = null;

function db(): postgres.Sql {
  const url = process.env.NEON_READER_URL;
  if (!url) throw new Error("NEON_READER_URL is not set");
  if (!sql) {
    const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
    sql = postgres(url, {
      ssl: local ? false : "require",
      max: local ? 1 : 3, // local test server (pglite) takes one connection
      idle_timeout: 30,
      connect_timeout: 10,
      prepare: false, // Neon pooler (PgBouncer, transaction mode)
    });
  }
  return sql;
}

export function dbConfigured(): boolean {
  return Boolean(process.env.NEON_READER_URL);
}

// "YYYY-MM" for the month we're in, in Sofia time.
export function currentMonth(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Sofia",
    year: "numeric",
    month: "2-digit",
  }).format(new Date());
}

export function lastMonths(n: number): string[] {
  const [y, m] = currentMonth().split("-").map(Number);
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    out.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
  }
  return out;
}

export type Row = {
  client_id: string;
  client_name: string;
  automation: string;
  label: string;
  ok_runs: number;
  items: number;
  errors: number;
  minutes: number;
};

export type LogEntry = {
  at: string;
  client_id: string;
  automation: string;
  workflow: string;
  status: string;
  items: number;
  minutes_saved: number;
  note: string | null;
};

// Same grouping as the n8n "NOX | Месечен отчет" flow, so the page and the
// email always show the same numbers. Month boundaries are Sofia time.
export async function monthSummary(month: string): Promise<Row[]> {
  if (!/^\d{4}-\d{2}$/.test(month)) throw new Error("bad month");
  const start = `${month}-01`;
  return db()<Row[]>`
    select c.id as client_id, c.name as client_name,
           t.key as automation, t.label_bg as label,
           (count(*) filter (where r.status = 'ok'))::int as ok_runs,
           coalesce(sum(r.items) filter (where r.status = 'ok'), 0)::int as items,
           (count(*) filter (where r.status = 'error'))::int as errors,
           coalesce(sum(r.minutes_saved), 0)::int as minutes
    from run_log r
    join clients c on c.id = r.client_id
    join automation_types t on t.key = r.automation
    where r.created_at >= (${start}::date)::timestamp at time zone 'Europe/Sofia'
      and r.created_at <  ((${start}::date) + interval '1 month')::timestamp at time zone 'Europe/Sofia'
    group by c.id, c.name, t.key, t.label_bg
    order by c.id, t.key
  `;
}

export async function recentEntries(limit = 25): Promise<LogEntry[]> {
  return db()<LogEntry[]>`
    select to_char(r.created_at at time zone 'Europe/Sofia', 'DD.MM.YYYY HH24:MI') as at,
           r.client_id, r.automation, r.workflow, r.status,
           coalesce(r.items, 0)::int as items,
           coalesce(r.minutes_saved, 0)::int as minutes_saved,
           r.note
    from run_log r
    order by r.created_at desc
    limit ${limit}
  `;
}
