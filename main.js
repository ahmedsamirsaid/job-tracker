import "@fontsource-variable/inter/index.css";
import "./style.css";
import {
  createElement,
  Columns3,
  Search,
  FileText,
  Settings,
  Plus,
  Users,
  ChevronDown,
  SlidersHorizontal,
  List,
  MapPin,
  Ellipsis,
  CalendarDays,
  X,
  ExternalLink,
  Trash2,
  Upload,
  Download,
  LogOut,
} from "lucide";
import {
  siStripe,
  siNotion,
  siSpotify,
  siGithub,
  siAirbnb,
  siLinear,
  siDropbox,
  siDiscord,
  siShopify,
  siUber,
  siVercel,
} from "simple-icons";
import { empty, readExcel, stages } from "./data";
import { cloud, load, save, login, logout, unlock } from "./store";
const $ = (s) => document.querySelector(s),
  main = $("main"),
  dialog = $("dialog");
const icon = (name, size = 17) => {
  const el = createElement(name);
  el.setAttribute("width", size);
  el.setAttribute("height", size);
  return el.outerHTML;
};
const esc = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (x) => "&#" + x.charCodeAt(0) + ";");
const link = (url, label) =>
  /^https?:\/\//i.test(url)
    ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${label} ${icon(ExternalLink, 15)}</a>`
    : "";
const button = (action, label, ico, cls = "", title = label) =>
  `<button type="button" data-act="${action}" class="${cls}" title="${esc(title)}" aria-label="${esc(title)}">${ico ? icon(ico) : ""}${label}</button>`;
const input = (name, label, value = "", type = "text", extra = "") =>
  `<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" ${extra}></label>`;
const options = (items, value) =>
  items
    .map((item, i) => {
      let [id, label] = Array.isArray(item) ? item : [item, item];
      return `<option value="${esc(id)}" ${String(id) === String(value) ? "selected" : ""}>${esc(label)}</option>`;
    })
    .join("");
const select = (name, label, items, value) =>
  `<label>${label}<select name="${name}">${options(items, value)}</select></label>`;
let state,
  db,
  page = location.hash === "#jobs" ? 1 : 0,
  list = false,
  query = "",
  owner = "",
  filters = {},
  timer,
  drag,
  busy = false;
const pages = ["Tracker", "Find jobs", "Resumes"];
const avatar = (i) =>
  `<span class="avatar a${i}" title="${esc(db.names[i])}">${esc(db.names[i].slice(0, 1).toUpperCase())}</span>`;
const people = () => db.names.map((n, i) => [i, n]);
const day = () =>
  new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
function notify(msg) {
  if (dialog.open) {
    let error = dialog.querySelector(".error") || document.createElement("p");
    error.className = "error";
    error.textContent = msg;
    dialog.append(error);
    error.scrollIntoView();
    return;
  }
  $("#toast").textContent = msg;
  clearTimeout(timer);
  timer = setTimeout(() => ($("#toast").textContent = ""), 4500);
}
function reset() {
  filters = {};
  query = "";
  owner = "";
}
function setState(s) {
  state = s;
  db = s.data;
  render();
}
async function commit(data, msg) {
  if (busy) return;
  busy = true;
  try {
    const next = await save(data, state.revision);
    dialog.close();
    setState(next);
    notify(msg);
  } finally {
    busy = false;
  }
}
const logos = {
  stripe: siStripe,
  notion: siNotion,
  spotify: siSpotify,
  github: siGithub,
  airbnb: siAirbnb,
  linear: siLinear,
  dropbox: siDropbox,
  discord: siDiscord,
  shopify: siShopify,
  uber: siUber,
  vercel: siVercel,
};
function logo(company) {
  const key = company.toLowerCase(),
    brand = Object.hasOwn(logos, key) && logos[key];
  let mark = brand
    ? `<svg viewBox="0 0 24 24" fill="#${brand.hex}"><path d="${brand.path}"/></svg>`
    : esc(company[0]);
  if (key === "figma")
    mark =
      '<svg viewBox="0 0 20 30"><path fill="#f24e1e" d="M10 0H5a5 5 0 000 10h5"/><path fill="#ff7262" d="M10 0h5a5 5 0 010 10h-5"/><path fill="#a259ff" d="M10 10H5a5 5 0 000 10h5"/><circle cx="15" cy="15" r="5" fill="#1abcfe"/><path fill="#0acf83" d="M10 20H5a5 5 0 105 5"/></svg>';
  if (key === "google") mark = "<b>G</b>";
  return `<span class="logo ${brand || ["google", "figma"].includes(key) ? key : ""}">${mark}</span>`;
}
function render() {
  $("header").innerHTML =
    `<div class="brand"><svg width="33" height="33" viewBox="0 0 32 32" fill="#5059e8"><path d="M2 8Q2 4 6 4H30L25 11H2ZM2 14H23L18 21H2ZM2 24H16L11 31H6Q2 31 2 27Z"/></svg>Jobflow</div><nav>${pages.map((p, i) => button("page" + i, p, [Columns3, Search, FileText][i], page === i ? "active" : "")).join("")}</nav><aside>${button("settings", "", Settings, "plain", "Workspace settings")}<button data-act="settings" class="pair" aria-label="Team members">${avatar(0) + avatar(1)}</button></aside>`;
  main.innerHTML = `<section><h1>${["Job tracker", "Find jobs", "Resumes"][page]}</h1>${db.demo || !db.jobs.length ? button("sheet", "Import Excel", Upload, "demo", "Import your workbook") : ""}${page === 1 ? "" : button(page ? "resume" : "add", page ? "Add resume" : "Add job", Plus, "primary")}</section><div id="workspace"></div>`;
  if (page === 1) return findJobs();
  if (page === 2) return resumes();
  $("#workspace").innerHTML =
    `<div class="tools"><label class="search">${icon(Search, 18)}<input id="query" placeholder="Search jobs..." aria-label="Search jobs" value="${esc(query)}"></label><div class="member">${icon(Users)}<select aria-label="Filter by member" id="member">${options([["", "All members"], ...people()], owner)}</select>${icon(ChevronDown, 14)}</div>${button("filters", "Filters" + (Object.values(filters).filter(Boolean).length ? " •" : ""), SlidersHorizontal)}<div class="view">${button("board", "Board", Columns3, !list ? "active" : "") + button("list", "List", List, list ? "active" : "")}</div></div><div id="results"></div>`;
  $("#query").oninput = (e) => {
    query = e.target.value;
    board();
  };
  $("#member").onchange = (e) => {
    owner = e.target.value;
    board();
  };
  board();
}
function card(j) {
  const i = stages.indexOf(j.stage),
    r = db.resumes.find((x) => x.id === j.resume);
  const date = j.follow || j.date;
  return `<article tabindex="0" role="button" draggable="true" data-job="${j.id}">
<div class="company">${logo(j.company)}<strong>${esc(j.company)}</strong><button type="button" data-menu="${j.id}" aria-label="Options for ${esc(j.role)}">${icon(Ellipsis, 19)}</button></div>
<div><h3>${esc(j.role)}</h3><div class="location">${icon(MapPin, 14)}${esc(j.location || "Location unknown")}</div></div>
<div class="tags">${j.mode ? `<span>${esc(j.mode)}</span>` : ""}${j.fit ? `<span class="fit f${fits.indexOf(j.fit)}">${esc(j.fit)} fit</span>` : ""}</div>
${list ? `<strong>${stages[i]}</strong>` : ""}
<footer>${avatar(j.owner)}${r ? `<span class="file" title="${esc(r.name)}">${icon(FileText, 15)}</span>` : ""}${date ? `<span class="date ${j.follow ? "due" : ""}" title="${j.follow ? "Follow up" : "Tracked"} ${esc(date)}">${icon(CalendarDays, 14)} ${j.follow ? "Due " : ""}${new Date(date + "T12:00").toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>` : ""}</footer></article>`;
}
const fits = ["Strong", "Medium", "Stretch"];
function board() {
  const jobs = db.jobs.filter(
    (j) =>
      (owner === "" || j.owner === +owner) &&
      Object.entries(filters).every(([k, v]) => !v || j[k] === v) &&
      [j.role, j.company, j.location, j.notes, j.mode]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const visible = filters.stage
    ? [filters.stage]
    : stages.filter((s) => s !== "Closed" || jobs.some((j) => j.stage === s));
  $("#results").innerHTML = list
    ? `<div class="rows">${jobs.map(card).join("") || "No matching jobs"}</div>`
    : `<div class="board">${visible
        .map((s) => {
          const i = stages.indexOf(s),
            group = jobs.filter((j) => j.stage === s);
          return `<div class="lane c${i}" data-column="${i}"><div class="lanehead"><i></i>${s}<small>${group.length}</small>${button("new" + i, "", Plus, "plain", "Add to " + s)}</div>${group.map(card).join("")}${button("new" + i, "Add job", Plus, "more")}</div>`;
        })
        .join("")}</div>`;
}
function panel(title, body, submit, handler, other = "") {
  dialog.innerHTML = `<form><section><h2>${esc(title)}</h2>${button("cancel", "", X, "plain", "Close")}</section>${body}<div class="actions">${other}${submit ? `<button class="primary">${submit}</button>` : ""}</div></form>`;
  dialog.querySelector("form").onsubmit = async (e) => {
    e.preventDefault();
    try {
      await handler(Object.fromEntries(new FormData(e.target)));
    } catch (err) {
      notify(err.message);
    }
  };
  dialog.showModal();
}
function job(j = {}) {
  const who = j.owner ?? Number(owner);
  panel(
    j.id ? "Edit job" : "Add job",
    `<div class="grid">${input("role", "Role", j.role, "text", "required") + input("company", "Company", j.company, "text", "required") + select("owner", "Member", people(), who) + select("stage", "Stage", stages, j.stage || filters.stage) + input("location", "Location", j.location) + input("mode", "Visa / work mode", j.mode, "text", 'list="modes"') + select("fit", "Fit", ["", ...fits], j.fit || filters.fit) + select("resume", "Resume", []) + input("date", "Tracked since", j.date || day(), "date") + input("follow", "Follow up", j.follow, "date")}</div><datalist id="modes"><option>Remote</option><option>Hybrid</option><option>On-site</option></datalist>${input("url", "Job link", j.url, "url", 'pattern="https?://.+"')}${link(j.url, "Open posting")}${j.checked ? input("checked", "Last checked", j.checked) : ""}<label>Notes<textarea name="notes">${esc(j.notes)}</textarea></label>`,
    j.id ? "Save changes" : "Add job",
    async (fields) => {
      if (!fields.role.trim() || !fields.company.trim())
        throw Error("Enter a role and company.");
      const item = {
        ...j,
        ...fields,
        id: j.id || crypto.randomUUID(),
        owner: +fields.owner,
      };
      if (
        item.leadId &&
        db.jobs.some(
          (x) =>
            x.id !== item.id &&
            x.owner === item.owner &&
            (x.leadId === item.leadId ||
              (leadUrl(x.url) === leadUrl(item.url) && item.url)),
        )
      )
        throw Error("This member already tracks this posting.");
      if (item.leadId && page === 1) leadFilters.member = String(item.owner);
      reset();
      await commit(
        {
          ...db,
          jobs: j.id
            ? db.jobs.map((x) => (x.id === item.id ? item : x))
            : [item, ...db.jobs],
        },
        "Job saved",
      );
    },
    j.id ? button("delete" + j.id, "Delete", Trash2, "danger") : "",
  );
  const member = $("[name=owner]");
  member.onchange = () => {
    $("[name=resume]").innerHTML = options(
      [
        ["", "No resume"],
        ...db.resumes
          .filter((r) => r.owner === +member.value)
          .map((r) => [r.id, r.name]),
      ],
      j.resume,
    );
  };
  member.onchange();
}
function resumes() {
  $("#workspace").innerHTML = `<div class="library">${db.names
    .map(
      (n, i) =>
        `<div><h2>${avatar(i)}${esc(n)}</h2>${
          db.resumes
            .filter((r) => r.owner === i)
            .map(
              (r) =>
                `<div class="entry">${icon(FileText, 24)}<div><strong>${esc(r.name)}</strong><p>${db.jobs.filter((j) => j.resume === r.id).length} jobs</p></div>${link(r.url, "Open")}${button("edit" + r.id, "Edit")}</div>`,
            )
            .join("") || "<p>No resumes yet</p>"
        }</div>`,
    )
    .join("")}</div>`;
}
function resume(r = {}) {
  panel(
    r.id ? "Edit resume" : "Add resume",
    input("name", "Version name", r.name, "text", "required") +
      (r.id ? "" : select("owner", "Member", people(), 0)) +
      input(
        "url",
        "Private document link",
        r.url,
        "url",
        'pattern="https?://.+"',
      ) +
      "<p>Use a restricted Drive or OneDrive link. Both teammates can see this URL. Manage file access with your document provider.</p>",
    "Save resume",
    (fields) => {
      const item = {
        id: crypto.randomUUID(),
        ...r,
        ...fields,
        owner: r.owner ?? +fields.owner,
      };
      return commit(
        {
          ...db,
          resumes: [item, ...db.resumes.filter((x) => x.id !== item.id)],
        },
        "Resume saved",
      );
    },
    r.id ? button("remove" + r.id, "Delete", Trash2, "danger") : "",
  );
}
const leadFilters = {
  keywords: "",
  place: "",
  arrangement: "",
  period: "",
  member: "0",
  order: "Recommended",
};
let feed,
  limit = 30;
const publicOnly = () =>
  !cloud && !state.revision && !db.jobs.length && location.hash === "#jobs";
const leadRank = (j) =>
  /\b(egypt|cairo|giza)\b/i.test(j.location)
    ? 0
    : j.mode === "Remote" &&
        /\b(emea|africa|worldwide|anywhere|global)\b/i.test(j.location)
      ? 1
      : 2;
function leadUrl(value) {
  if (!URL.canParse(value)) return "";
  const u = new URL(value);
  u.hash = "";
  for (const k of [...u.searchParams.keys()])
    if (/^(utm_|gh_src|ref$|source$)/i.test(k)) u.searchParams.delete(k);
  return u.href.replace(/\/$/, "");
}
async function findJobs() {
  const root = $("#workspace");
  if (publicOnly()) {
    $("header").innerHTML =
      '<div class="brand">Jobflow</div><a href="./">Open private board</a>';
    $("main section").innerHTML = "<h1>Find jobs</h1>";
  }
  root.innerHTML = `<div id="openings"><p role="status">Checking openings…</p></div><details class="external"><summary>Search other job boards</summary><div class="finder">${input("keywords", "Job title or skills", "Software Engineer") + input("place", "Location", "Egypt")}<div id="sites"></div>${publicOnly() ? "" : button("capture", "Add job", Plus, "primary")}</div></details>`;
  function update() {
    const q = encodeURIComponent($(".finder [name=keywords]").value),
      l = encodeURIComponent($(".finder [name=place]").value);
    $("#sites").innerHTML =
      link(
        "https://www.linkedin.com/jobs/search/?keywords=" +
          q +
          "&location=" +
          l,
        "LinkedIn",
      ) +
      link("https://www.indeed.com/jobs?q=" + q + "&l=" + l, "Indeed") +
      link("https://wuzzuf.net/search/jobs/?q=" + q + "%20" + l, "Wuzzuf") +
      link("https://www.google.com/search?q=" + q + "+jobs+" + l, "Google");
  }
  $(".finder").oninput = update;
  update();
  const box = $("#openings");
  try {
    const response = await fetch("./jobs.json", { cache: "no-cache" });
    if (!response.ok) throw Error();
    const data = await response.json();
    if (!root.isConnected) return;
    feed = data;
    const total = Object.keys(feed.checks).length;
    const newlyFound = feed.jobs.filter((j) => j.found === feed.checked).length;
    box.innerHTML = `<div class="feedmeta"><p>Checked ${esc(feed.checked)} · ${total - feed.failed.length} of ${total} employer boards updated</p>${feed.failed.length ? `<details><summary>Refresh issues (${feed.failed.length})</summary><p>Last known jobs retained where available. ${feed.failed.map(esc).join(", ")}</p></details>` : ""}<p>Check location and visa requirements on each posting. Remote roles may be country-specific.</p></div>
   <form id="leadFilters">
   ${input("keywords", "Role or company", leadFilters.keywords, "search", 'placeholder="AI, backend, Python…"')}
   ${input("place", "Location", leadFilters.place, "search", 'placeholder="Egypt, EMEA, London…"')}
   ${select("arrangement", "Work mode", [["", "All modes"], "Remote", "On-site", "Hybrid", "Unspecified"], leadFilters.arrangement)}
   ${select(
     "period",
     "First found",
     [
       ["", "Any time"],
       ["latest", "Latest day (" + newlyFound + ")"],
       ["week", "Past 7 days"],
     ],
     leadFilters.period,
   )}
   ${publicOnly() ? "" : select("member", "Track for", people(), leadFilters.member)}
   </form><div class="leadsummary"><strong id="leadCount" role="status"></strong><select aria-label="Sort openings" id="leadSort">${options(["Recommended", "Recently found", "Recently posted"], leadFilters.order)}</select></div>
   <div id="leads"></div><button id="nextLeads" type="button">Show more jobs</button>`;
    const form = $("#leadFilters");
    form.onsubmit = (e) => e.preventDefault();
    form.oninput = () => {
      Object.assign(leadFilters, Object.fromEntries(new FormData(form)));
      limit = 30;
      showLeads();
    };
    $("#leadSort").onchange = (e) => {
      leadFilters.order = e.target.value;
      limit = 30;
      showLeads();
    };
    $("#nextLeads").onclick = () => {
      limit += 30;
      showLeads();
    };
    showLeads();
  } catch {
    box.innerHTML =
      "<p>Could not load jobs. Try again or search other boards below.</p>" +
      button("page1", "Retry");
  }
}
function showLeads() {
  const f = leadFilters;
  const words = f.keywords.toLowerCase().trim().split(/\s+/);
  const place = f.place.trim().toLowerCase();
  const saved = db.jobs.filter((j) => j.owner === +f.member);
  const ids = new Set(saved.map((j) => j.leadId).filter(Boolean)),
    urls = new Set(saved.map((j) => leadUrl(j.url)).filter(Boolean));
  const tracked = (j) => ids.has(j.id) || urls.has(leadUrl(j.url));
  const jobs = feed.jobs.filter(
    (j) =>
      (!f.arrangement || f.arrangement === j.mode) &&
      (!f.period ||
        (f.period === "latest"
          ? j.found === feed.checked
          : Date.parse(feed.checked) - Date.parse(j.found) < 7 * 86400000)) &&
      j.location.toLowerCase().includes(place) &&
      words.every((w) => (j.role + " " + j.company).toLowerCase().includes(w)),
  );
  if (f.order === "Recommended") jobs.sort((a, b) => leadRank(a) - leadRank(b));
  if (f.order === "Recently posted")
    jobs.sort((a, b) => b.published.localeCompare(a.published));
  $("#leadCount").textContent = jobs.length.toLocaleString() + " openings";
  $("#leads").innerHTML =
    jobs
      .slice(0, limit)
      .map((j) => {
        const stale = feed.failed.includes(j.source);
        const locations = j.location
          .split(" · ")
          .sort((a, b) => Number(/egypt/i.test(b)) - Number(/egypt/i.test(a)));
        const loc =
          locations.length > 3
            ? `<details><summary>${esc(locations.slice(0, 2).join(" · "))} +${locations.length - 2} more</summary>${esc(locations.slice(2).join(" · "))}</details>`
            : esc(j.location);
        return `<div class="lead">${logo(j.company)}<div><strong>${esc(j.role)}</strong><p>${esc(j.company)} · ${esc(j.mode)}</p><div class="places">${loc}</div></div><div><p>${j.published ? "Posted " + esc(j.published) : "Posting date unknown"}</p><p>${stale ? "Last checked " + esc(feed.checks[j.source]) : "Found " + esc(j.found)}</p></div><div class="actions">${link(j.url, "Posting")}${publicOnly() ? "" : tracked(j) ? '<span class="tracked">Tracked</span>' : button("track:" + j.id, "Track", Plus)}</div></div>`;
      })
      .join("") || "<p>No matches. Try a broader role or location.</p>";
  $("#nextLeads").hidden = jobs.length <= limit;
}
function settings() {
  panel(
    "Workspace settings",
    `<p>${cloud ? "Shared workspace. Changes sync every 10 seconds." : "Local workspace. Changes stay in this browser."} ${db.demo ? "You’re viewing sample data. Import your workbook or start fresh to replace it." : ""}</p><div class="grid">${db.names.map((n, i) => input("name" + i, "Member " + (i + 1), n, "text", 'required maxlength="36"')).join("")}</div><h3>Workspace data</h3><div class="actions">${button("import", "Import Excel", Upload) + button("backup", "Export JSON", Download) + button("restore", "Restore JSON", Upload)}</div><input hidden id="file" type="file">${db.demo ? button("fresh", "Start fresh", Trash2, "danger") : ""}${cloud ? button("logout", "Sign out", LogOut) : ""}`,
    "Save names",
    (f) => commit({ ...db, names: [f.name0, f.name1] }, "Members updated"),
  );
}
function validate(d) {
  if (
    d?.names?.length !== 2 ||
    !d.names.every((n) => typeof n === "string" && n) ||
    ![d.jobs, d.resumes].every(
      (a) =>
        Array.isArray(a) &&
        a.every(
          (x) => /^[a-f0-9-]{36}$/.test(x.id) && [0, 1].includes(x.owner),
        ),
    ) ||
    !d.jobs.every(
      (j) =>
        typeof j.company === "string" && j.role && stages.includes(j.stage),
    )
  )
    throw Error("Invalid workspace backup.");
  return d;
}
function importFile(excel) {
  const file = $("#file");
  file.accept = excel ? ".xlsx" : ".json";
  file.onchange = async () => {
    try {
      const f = file.files[0];
      if (!f) return;
      const d = validate(
        excel ? await readExcel(f) : JSON.parse(await f.text()),
      );
      if (
        confirm(
          "Replace all current jobs and resumes with " +
            d.jobs.length +
            " jobs for " +
            d.names.join(" and ") +
            "?" +
            (cloud ? " Both teammates will see this change." : ""),
        )
      ) {
        reset();
        await commit(d, "Workspace imported");
      }
    } catch (e) {
      notify(e.message);
    }
  };
  file.click();
}
async function act(a) {
  if (a.startsWith("page")) {
    page = +a.slice(-1);
    history.replaceState(
      null,
      "",
      location.pathname + (page === 1 ? "#jobs" : ""),
    );
    return render();
  }
  if (a === "sheet") {
    settings();
    return importFile(true);
  }
  if (a === "cancel") return dialog.close();
  if (a === "settings") return settings();
  if (a === "logout") return logout();
  if (
    a === "fresh" &&
    confirm("Remove the demo workspace, including any edits?")
  ) {
    reset();
    return commit(empty(), "Ready for your jobs");
  }
  if (a === "import" || a === "restore") return importFile(a === "import");
  if (a === "backup") {
    const anchor = document.createElement("a");
    anchor.href = URL.createObjectURL(
      new Blob([JSON.stringify(db)], { type: "application/json" }),
    );
    anchor.download = "jobflow-backup.json";
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(anchor.href), 1000);
    return;
  }
  if (a.startsWith("track:")) {
    const lead = feed.jobs.find((j) => j.id === a.slice(6));
    if (!lead || publicOnly()) return;
    const { company, role, location, url, mode, id } = lead;
    const locations = location.split(" · ");
    const preferred = leadFilters.place.trim().toLowerCase() || "egypt";
    const selected =
      locations.find((x) => x.toLowerCase().includes(preferred)) ||
      locations[0];
    return job({
      leadId: id,
      company,
      role,
      location: locations.length > 3 ? selected : location,
      notes:
        locations.length > 3
          ? "Multiple locations listed. See the posting for eligibility."
          : "",
      url,
      mode,
      stage: "To check",
      owner: +leadFilters.member,
    });
  }
  if (a === "add") return job();
  if (a === "capture") {
    const role = $(".finder [name=keywords]").value,
      location = $(".finder [name=place]").value;
    page = 0;
    history.replaceState(null, "", location.pathname);
    render();
    return job({ role, location });
  }
  if (a.startsWith("new")) return job({ stage: stages[+a.slice(-1)] });
  if (a === "resume") return resume();
  if (a.startsWith("edit"))
    return resume(db.resumes.find((r) => r.id === a.slice(4)));
  if (a.startsWith("delete") && confirm("Delete this job?"))
    return commit(
      { ...db, jobs: db.jobs.filter((j) => j.id !== a.slice(6)) },
      "Job deleted",
    );
  if (
    a.startsWith("remove") &&
    confirm("Remove this resume and unlink it from jobs?")
  )
    return commit(
      {
        ...db,
        resumes: db.resumes.filter((r) => r.id !== a.slice(6)),
        jobs: db.jobs.map((j) =>
          j.resume === a.slice(6) ? { ...j, resume: "" } : j,
        ),
      },
      "Resume removed",
    );
  if (a === "filters")
    return panel(
      "Filter jobs",
      select("stage", "Stage", [["", "All stages"], ...stages], filters.stage) +
        select("fit", "Fit", [["", "All ratings"], ...fits], filters.fit) +
        select(
          "mode",
          "Visa / work mode",
          [
            ["", "All types"],
            ...new Set(db.jobs.map((j) => j.mode).filter(Boolean)),
          ],
          filters.mode,
        ),
      "Apply filters",
      (f) => {
        filters = f;
        dialog.close();
        render();
      },
      button("clear", "Clear all"),
    );
  if (a === "clear") {
    reset();
    dialog.close();
    render();
  }
  if (["list", "board"].includes(a)) {
    list = a === "list";
    render();
  }
}
document.onclick = (e) => {
  const action = e.target.closest("[data-act]")?.dataset.act;
  if (action) return act(action).catch((err) => notify(err.message));
  const id = e.target.closest("article")?.dataset.job;
  if (!id) return;
  const j = db.jobs.find((j) => j.id === id);
  if (e.target.closest("[data-menu]"))
    panel(
      j.company,
      select("stage", "Move to", stages, j.stage) + link(j.url, "Open posting"),
      "Save stage",
      (f) => move(id, f.stage),
      button("delete" + id, "Delete", Trash2, "danger"),
    );
  else job(j);
};
document.onkeydown = (e) => {
  if (e.target.matches("article") && ["Enter", " "].includes(e.key)) {
    e.preventDefault();
    e.target.click();
  }
};
function move(id, stage) {
  return commit(
    { ...db, jobs: db.jobs.map((j) => (j.id === id ? { ...j, stage } : j)) },
    "Moved to " + stage,
  );
}
document.ondragstart = (e) => {
  drag = e.target.closest("article")?.dataset.job;
  if (drag) e.dataTransfer.setData("text/plain", drag);
};
document.ondragover = (e) => {
  if (drag && e.target.closest(".lane")) {
    e.preventDefault();
    $(".over")?.classList.remove("over");
    e.target.closest(".lane").classList.add("over");
  }
};
document.ondragend = () => {
  drag = null;
  $(".over")?.classList.remove("over");
};
document.ondrop = (e) => {
  const col = e.target.closest(".lane");
  if (drag && col) {
    e.preventDefault();
    move(drag, stages[col.dataset.column]).catch((err) => notify(err.message));
  }
};
async function start() {
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get("unlock");
    if (token !== null) history.replaceState(null, "", location.pathname);
    let s = await load();
    if (!cloud && token !== null) {
      try {
        s = await unlock(s, token);
      } catch (e) {
        notify(e.message);
      }
    }
    if (!s) {
      main.innerHTML = `<form class="finder"><h1>Jobflow</h1>${input("email", "Email", "", "email", "required") + input("password", "Password", "", "password", "required")}<button class="primary">Sign in</button></form>`;
      $(".finder").onsubmit = async (e) => {
        e.preventDefault();
        try {
          await login(Object.fromEntries(new FormData(e.target)));
          start();
        } catch (err) {
          notify(err.message);
        }
      };
      return;
    }
    validate(s.data);
    if (
      !cloud &&
      !s.revision &&
      !s.data.jobs.length &&
      location.hash !== "#jobs" &&
      !location.hash.startsWith("#launch=")
    ) {
      state = s;
      db = s.data;
      main.innerHTML = `<div class="finder"><h1>Open your private board</h1><a href="./#jobs">Browse public job openings</a><p>Open your team’s private link once in this browser. After that, this address will open your saved jobs. Anyone with the private link can read the initial snapshot.</p><form id="unlock"><label>Private link<input type="password" autocomplete="off" required placeholder="Paste the full private link"></label><button class="primary">Unlock board</button></form><p>Edits stay in this browser.</p><div class="actions">${button("sheet", "Import Excel", Upload)}<button type="button" id="blank">Start empty</button></div></div>`;
      $("#unlock").onsubmit = async (e) => {
        e.preventDefault();
        const value = $("#unlock input").value.trim().split("#unlock=").pop();
        try {
          await unlock(s, value);
          location.reload();
        } catch (error) {
          notify(error.message);
        }
      };
      $("#blank").onclick = async () => {
        await save(empty(), 0);
        location.reload();
      };
      return;
    }
    setState(s);
    if (!cloud && location.hash.startsWith("#launch=") && window.opener) {
      const nonce = location.hash.slice(8);
      history.replaceState(null, "", location.pathname);
      if (db.jobs.length || s.revision !== 0) {
        notify("Opened your saved board");
        window.opener = null;
      } else {
        const parentWindow = window.opener;
        async function receive(e) {
          if (
            e.source !== parentWindow ||
            e.origin !== "null" ||
            e.data?.nonce !== nonce
          )
            return;
          window.removeEventListener("message", receive);
          window.opener = null;
          try {
            const file = new Blob([
              Uint8Array.from(atob(e.data.workbook), (c) => c.charCodeAt(0)),
            ]);
            const data = validate(await readExcel(file));
            if (
              state.revision === 0 &&
              !db.jobs.length &&
              confirm(
                "Open " +
                  data.jobs.length +
                  " jobs for " +
                  data.names.join(" and ") +
                  " in this browser?",
              )
            )
              await commit(data, "Workbook loaded");
          } catch (err) {
            notify(err.message);
          }
        }
        window.addEventListener("message", receive);
        parentWindow.postMessage(nonce, "*");
      }
    }
    setInterval(async () => {
      if (dialog.open || busy || drag || page === 1 || document.hidden) return;
      try {
        const latest = await load();
        if (!latest) return location.reload();
        if (
          latest.revision !== state.revision &&
          !dialog.open &&
          !busy &&
          !drag
        )
          setState(latest);
      } catch {
        notify("Sync failed. Check your connection or reload.");
      }
    }, 10000);
  } catch (err) {
    main.textContent = err.message;
    if (cloud)
      main.insertAdjacentHTML(
        "beforeend",
        button("logout", "Sign out", LogOut),
      );
  }
}
start();

window.addEventListener("hashchange", () => {
  if (location.hash.startsWith("#unlock=") || location.hash === "#jobs")
    location.reload();
});
