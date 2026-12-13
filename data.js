import { unzipSync, strFromU8 } from "fflate";
export const stages = [
  "To check",
  "To apply",
  "Applied",
  "Interview",
  "Offer",
  "Closed",
];
export const empty = () => ({
  names: ["Me", "Teammate"],
  jobs: [],
  resumes: [],
});
export async function readExcel(file) {
  const files = unzipSync(new Uint8Array(await file.arrayBuffer()), {
    filter: (f) => f.name.startsWith("xl/") && f.originalSize < 5000000,
  });
  const xml = (path) =>
    new DOMParser().parseFromString(
      files[path] ? strFromU8(files[path]) : "<empty/>",
      "application/xml",
    );
  const all = (el, q) => Array.from(el.getElementsByTagName(q));
  const strings = all(xml("xl/sharedStrings.xml"), "si").map(
    (x) => x.textContent,
  );
  const names = all(xml("xl/workbook.xml"), "sheet")
    .slice(0, 2)
    .map((x) => x.getAttribute("name"));
  if (names.length !== 2) throw Error("Expected two teammate sheets.");
  const jobs = [],
    resumes = [];
  names.forEach((name, owner) => {
    const path = "sheet" + (owner + 1) + ".xml";
    const sheet = xml("xl/worksheets/" + path);
    const targets = new Map(
      all(xml("xl/worksheets/_rels/" + path + ".rels"), "Relationship").map(
        (x) => [x.getAttribute("Id"), x.getAttribute("Target")],
      ),
    );
    const links = new Map(
      all(sheet, "hyperlink").map((x) => [
        x.getAttribute("ref"),
        targets.get(x.getAttribute("r:id")),
      ]),
    );
    const rows = all(sheet, "row").map((row) => {
      const fields = {};
      for (const c of all(row, "c")) {
        const ref = c.getAttribute("r"),
          v = c.textContent.trim();
        fields[ref[0]] =
          links.get(ref) || (c.getAttribute("t") === "s" ? strings[+v] : v);
      }
      return fields;
    });
    if (rows[0]?.A !== "Role" || rows[0]?.B !== "Company")
      throw Error("Use the original Job tracker.xlsx column order.");
    for (const {
      A: role,
      B: company,
      C: location,
      D: mode,
      E: fit,
      F: name,
      G: stage,
      H: checked,
      I: url,
      J: notes,
    } of rows.slice(1)) {
      if (!role && !company) continue;
      if (!role || !company || !stages.includes(stage))
        throw Error("Check role, company and status in " + names[owner]);
      let resume = resumes.find((r) => r.name === name && r.owner === owner);
      if (name && !resume) {
        resume = { id: crypto.randomUUID(), owner, name, url: "" };
        resumes.push(resume);
      }
      jobs.push({
        id: crypto.randomUUID(),
        owner,
        role,
        company,
        location,
        mode,
        fit,
        resume: resume?.id,
        stage,
        checked,
        url: url === "Open" ? "" : url,
        notes,
      });
    }
  });
  if (!jobs.length) throw Error("No applications found.");
  return { jobs, names, resumes };
}
