import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import boards from "./sources.json" with { type: "json" };

const endpoints = {
  greenhouse: (slug) =>
    "https://boards-api.greenhouse.io/v1/boards/" + slug + "/jobs",
  ashby: (slug) => "https://api.ashbyhq.com/posting-api/job-board/" + slug,
  lever: (slug) => "https://api.lever.co/v0/postings/" + slug + "?mode=json",
  workable: (slug) =>
    "https://apply.workable.com/api/v1/widget/accounts/" + slug,
  smartrecruiters: (slug, n) =>
    "https://api.smartrecruiters.com/v1/companies/" +
    slug +
    "/postings?limit=100&offset=" +
    n,
};

async function get(url) {
  for (let n = 0; n < 2; n++) {
    const r = await fetch(url, {
      signal: AbortSignal.timeout(45000),
      headers: {
        accept: "application/json",
        "user-agent":
          "Jobflow/1.0 (+https://github.com/ahmedsamirsaid/job-tracker)",
      },
    });
    if (r.ok) return r.json();
    if (r.status === 429)
      throw Object.assign(Error("rate limited"), { limited: true });
    if (r.status < 500 || n === 1) throw Error("HTTP " + r.status);
    await delay(2500);
  }
}
async function fetchBoard(type, slug) {
  const all = [];
  do {
    const payload = await get(endpoints[type](slug, all.length));
    const rows =
      type === "lever"
        ? payload
        : type === "smartrecruiters"
          ? payload.content
          : payload.jobs;
    if (!Array.isArray(rows)) throw Error("unexpected feed format");
    all.push(...rows);
    if (type !== "smartrecruiters" || all.length >= payload.totalFound)
      return all;
    if (!rows.length || all.length > 20000)
      throw Error("incomplete pagination");
    await delay(600);
  } while (true);
}

const relevant =
  /\b(?:software|full[ -]?stack|back[ -]?end|front[ -]?end|web|python|ruby|java|node\.?js|react|mobile|android|ios|platform|infrastructure|cloud|devops|site reliability|data|mlops|machine learning|deep learning|computer vision|artificial intelligence|applied|research|ai|ml|genai|nlp|llm|generative ai|founding|product|systems|distributed systems|automation|security|analytics|inference|robotics|model|forward deployed)\b/i;
const occupation =
  /\b(?:engineers?|developers?|scientists?|programmers?|researchers?|swe|sde|mlops|research fellow|research intern|research associate|research scientist|research lead|technical staff)\b/i;
export function matches(role) {
  return (
    ((occupation.test(role) && relevant.test(role)) ||
      /\b(?:swe|sde|member of technical staff|software engineering intern|engineering intern|machine learning intern)\b/i.test(
        role,
      )) &&
    !/\b(?:recruiter|account executive|sales engineer|solutions? consultant|mechanical engineer|electrical engineer|customer support|sales development|business developer|developer relations|developer advocate|field service engineer|facility engineer|data center technician)\b/i.test(
      role,
    )
  );
}
const compact = (s) =>
  String(s || "")
    .replace(/\s+/g, " ")
    .trim();
const hash = (x) => createHash("sha256").update(x).digest("hex").slice(0, 24);
const date = (x) =>
  x && Number.isFinite(Date.parse(x))
    ? new Date(x).toISOString().slice(0, 10)
    : "";
export function normalize(type, slug, company, j, today) {
  const role = compact(j.title || j.name || j.text);
  if (
    !matches(role) ||
    j.isListed === false ||
    (j.application_deadline &&
      date(j.application_deadline) &&
      date(j.application_deadline) < today)
  )
    return;
  const id = j.id || j.shortcode;
  const url =
    type === "smartrecruiters"
      ? "https://jobs.smartrecruiters.com/" + slug + "/" + j.id
      : j.absolute_url || j.jobUrl || j.hostedUrl || j.url;
  if (!id || !URL.canParse(url) || new URL(url).protocol !== "https:")
    throw Error("missing posting identity");
  let places;
  switch (type) {
    case "greenhouse":
      places = [j.location?.name];
      break;
    case "ashby":
      places = [
        j.location,
        ...(j.secondaryLocations || []).map((s) => s.location),
      ];
      break;
    case "lever":
      places = [j.categories?.location, ...(j.categories?.allLocations || [])];
      break;
    case "workable":
      places = [
        ...(j.locations || [])
          .filter((l) => !l.hidden)
          .map((l) => [l.city, l.country].filter(Boolean).join(", ")),
      ];
      if (!places.length)
        places = [[j.city, j.country].filter(Boolean).join(", ")];
      break;
    case "smartrecruiters":
      places = [j.location?.fullLocation?.replace(/,\s*,/g, ",")];
      break;
  }
  const location =
    [...new Set(places.map(compact).filter(Boolean))].join(" · ") ||
    "Not specified";
  const explicit = String(j.workplaceType || "").toLowerCase();
  const text = role + " " + location;
  let mode = "Unspecified";
  if (explicit === "hybrid" || j.location?.hybrid || /\bhybrid\b/i.test(text))
    mode = "Hybrid";
  else if (/^on[ -]?site$/.test(explicit) || /\bon[ -]?site\b/i.test(text))
    mode = "On-site";
  else if (
    explicit === "remote" ||
    j.isRemote ||
    j.telecommuting ||
    j.location?.remote ||
    /\b(?:remote|home[ -]based|work from home|distributed globally)\b/i.test(
      text,
    )
  )
    mode = "Remote";
  else if (
    type === "smartrecruiters" &&
    j.location?.remote === false &&
    j.location?.hybrid === false
  )
    mode = "On-site";
  const published = date(
    j.first_published || j.publishedAt || j.releasedDate || j.published_on,
  );
  if (published > today) return;
  return {
    id: hash(type + ":" + slug + ":" + id),
    source: type + ":" + slug,
    company,
    role,
    location,
    mode,
    url,
    published,
  };
}

// Retain historical identities even after the employer removes the job.
export function merge(previous, history, results, today) {
  const jobs = [],
    seen = new Set(),
    urls = new Set();
  const success = new Set(results.filter((r) => r.jobs).map((r) => r.source));
  const sources = new Set(results.map((r) => r.source));
  let added = 0;
  for (const j of [
    ...results.flatMap((r) => r.jobs || []),
    ...previous.filter((j) => sources.has(j.source) && !success.has(j.source)),
  ]) {
    const url = new URL(j.url);
    url.hash = "";
    for (const k of [...url.searchParams.keys()])
      if (/^(utm_|gh_src|ref$|source$)/i.test(k)) url.searchParams.delete(k);
    const alias = hash(url.href);
    if (seen.has(j.id) || urls.has(alias)) continue;
    seen.add(j.id);
    urls.add(alias);
    let found = history[j.id] || history[alias] || j.found;
    if (!found) {
      found = today;
      added++;
    }
    history[j.id] = history[alias] = found;
    jobs.push({ ...j, found });
  }
  jobs.sort(
    (a, b) =>
      b.found.localeCompare(a.found) ||
      b.published.localeCompare(a.published) ||
      a.id.localeCompare(b.id),
  );
  return { jobs, added, history };
}

const read = (file, fallback) =>
  existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : fallback;
async function main() {
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Africa/Cairo",
  }).format(new Date());
  const previous = read("public/jobs.json", { jobs: [], checks: {} });
  const history = read("scripts/seen.json", {});
  const results = [];
  await Promise.all(
    Object.entries(boards).map(async ([type, accounts]) => {
      let limited = false;
      for (const [slug, company] of Object.entries(accounts)) {
        const source = type + ":" + slug;
        try {
          if (limited) throw Error("paused after rate limit");
          const rows = await fetchBoard(type, slug);
          if (rows.some((row) => !row || !(row.title || row.name || row.text)))
            throw Error("invalid response");
          const jobs = rows
            .map((j) => normalize(type, slug, company, j, today))
            .filter(Boolean);
          results.push({ source, jobs });
          console.log(source, rows.length, "listings,", jobs.length, "matches");
        } catch (err) {
          limited ||= err.limited === true;
          console.warn(
            "::warning::" + source + " " + err.message.slice(0, 100),
          );
          results.push({ source });
        }
        if (!limited) await delay(850);
      }
    }),
  );
  results.sort((a, b) => a.source.localeCompare(b.source));
  const ok = results.filter((r) => r.jobs);
  if (!ok.length || !ok.some((r) => r.jobs.length))
    throw Error("No usable sources, preserving last good feed");
  const { jobs, added } = merge(previous.jobs, history, results, today);
  const checks = Object.fromEntries(
    results.map((r) => [
      r.source,
      r.jobs ? today : previous.checks[r.source] || null,
    ]),
  );
  const failed = results.filter((r) => !r.jobs).map((r) => r.source);
  const output = { checked: today, checks, failed, jobs };
  writeFileSync("public/jobs.json", JSON.stringify(output, null, 2) + "\n");
  writeFileSync("scripts/seen.json", JSON.stringify(history, null, 2) + "\n");
  const msg =
    ok.length +
    "/" +
    results.length +
    " boards checked, " +
    added +
    " new, " +
    jobs.length +
    " listed. " +
    failed.length +
    " failures.";
  console.log(msg);
  if (process.env.GITHUB_STEP_SUMMARY)
    writeFileSync(process.env.GITHUB_STEP_SUMMARY, msg + "\n");
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await main();
