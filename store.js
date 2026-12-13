import { empty, readExcel } from "./data";
const url = import.meta.env.VITE_SUPABASE_URL,
  key = import.meta.env.VITE_SUPABASE_KEY;
export const cloud = !!(url && key);
const client = cloud
  ? (await import("@supabase/supabase-js")).createClient(url, key, {
      auth: { detectSessionInUrl: false },
    })
  : null;
const localKey = "jobflow:" + location.pathname;
export async function login(credentials) {
  const { error } = await client.auth.signInWithPassword(credentials);
  if (error) throw error;
}
export async function logout() {
  await client.auth.signOut({ scope: "local" });
  location.reload();
}
export async function load() {
  if (!cloud) {
    const raw = localStorage.getItem(localKey);
    const saved = JSON.parse(raw);
    if (saved && !(saved.data.demo && saved.revision === 0)) return saved;
    let data = empty();
    if (["localhost", "127.0.0.1"].includes(location.hostname)) {
      const result = await fetch("./local-workbook", {
        headers: { "X-Jobflow": "local" },
      });
      if (
        result.ok &&
        result.headers.get("Content-Type")?.includes("spreadsheetml")
      )
        data = await readExcel(result);
      else if (result.status !== 404)
        throw Error(
          "Unable to read the local workbook. Check the preview server.",
        );
    }
    if (localStorage.getItem(localKey) === raw)
      localStorage.setItem(localKey, JSON.stringify({ revision: 0, data }));
    return JSON.parse(localStorage.getItem(localKey));
  }
  if (!(await client.auth.getSession()).data.session) return null;
  const { data, error } = await client
    .from("tracker")
    .select("revision,data")
    .eq("id", 1)
    .single();
  if (error)
    throw Error(
      "Cannot access this workspace. Check your membership and connection.",
    );
  return data;
}
export async function save(data, revision) {
  const next = { data, revision: revision + 1 };
  if (cloud) {
    const result = await client
      .from("tracker")
      .update(next)
      .eq("id", 1)
      .eq("revision", revision)
      .select("revision");
    if (result.error) throw result.error;
    if (result.data.length) return next;
  } else if ((await load()).revision === revision) {
    localStorage.setItem(localKey, JSON.stringify(next));
    return next;
  }
  throw Error(
    "The board changed. Close this panel and reopen the job to retry.",
  );
}
