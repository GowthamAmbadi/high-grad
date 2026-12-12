import { createClient } from "@supabase/supabase-js";
import { fields, kinds, type Kind, type Data, type Field } from "../../../lib/workspace";

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

async function authorize(request: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const token = request.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  if (!url || !key || !token) return null;
  const db = createClient(url, key, {
    global: { headers: { Authorization: "Bearer " + token } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data } = await db.auth.getUser(token);
  return data.user ? { db, owner: data.user.id } : null;
}

export async function GET(request: Request) {
  const auth = await authorize(request);
  if (!auth) return reply({ error: "Sign in to access your workspace." }, 401);
  const results = await Promise.all(kinds.map(kind => auth.db.from(kind).select("*").eq("owner", auth.owner).order("updated_at", { ascending: false }).order("id")));
  if (results.some(result => result.error)) return reply({ error: "Could not load the workspace. Check the database setup and try again." }, 503);
  return reply(Object.fromEntries(kinds.map((kind, index) => [kind, results[index].data])));
}

function validUrl(value: string) {
  try {
    return ["https:", "http:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

function validate(kind: Kind, data: Record<string, unknown>): Data | string {
  const result: Data = {};
  const extra: Field[] = kind === "programs" ? [{ key: "shortlist", label: "Shortlist" }]
    : kind === "applications" ? [{ key: "documents", label: "Document checklist" }] : [];
  for (const field of [...fields[kind], ...extra]) {
    const value = data[field.key] ?? "";
    if (typeof value !== "string" || value.length > 12000) return field.label + " is invalid.";
    const cleaned = value.trim();
    if (field.required && !cleaned) return field.label + " is required.";
    if (cleaned && field.options && !field.options.includes(cleaned)) return field.label + " is invalid.";
    if (cleaned && field.type === "url" && !validUrl(cleaned)) return "Enter a valid website URL.";
    if (cleaned && field.type === "date") {
      const date = new Date(cleaned + "T12:00:00Z");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(cleaned) || Number.isNaN(+date) || date.toISOString().slice(0, 10) !== cleaned) return "Enter a valid date.";
    }
    result[field.key] = cleaned;
  }
  return result;
}

export async function PUT(request: Request) {
  const auth = await authorize(request);
  if (!auth) return reply({ error: "Sign in to save your workspace." }, 401);
  const body = await request.json().catch(() => null);
  const kind = body?.kind as Kind;
  const entry = body?.entry;
  if (!kinds.includes(kind) || typeof entry?.id !== "string" || !uuid.test(entry.id) ||
      !Number.isSafeInteger(entry.version) || entry.version < 0 ||
      !entry.data || typeof entry.data !== "object" || Array.isArray(entry.data)) {
    return reply({ error: "Invalid workspace entry." }, 400);
  }

  const data = validate(kind, entry.data);
  if (typeof data === "string") return reply({ error: data }, 400);
  const parentKey = kind === "programs" ? "university_id" : kind === "applications" ? "program_id" : null;
  if (parentKey && (typeof entry[parentKey] !== "string" || !uuid.test(entry[parentKey]))) {
    return reply({ error: "Choose an existing university or program." }, 400);
  }
  const values = { data, ...(parentKey ? { [parentKey]: entry[parentKey] } : {}) };
  const table = auth.db.from(kind);
  const update = entry.version > 0;
  const query = update
    ? table.update(values).eq("owner", auth.owner).eq("id", entry.id).eq("version", entry.version)
    : table.insert({ ...values, id: entry.id, owner: auth.owner });
  const { data: saved, error } = await query.select().maybeSingle();

  if (error?.code === "23503") return reply({ error: "The related university or program no longer exists." }, 409);
  if (error?.code === "23505" || (!error && !saved)) {
    return reply({ error: "This entry changed in another session. Reload the workspace before editing it again." }, 409);
  }
  if (error) return reply({ error: "Could not save this entry. Try again." }, 503);
  return reply(saved);
}
