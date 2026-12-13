import test from "node:test";
import assert from "node:assert/strict";
import { matches, merge, normalize } from "./collect.mjs";
const today = "2026-12-13",
  source = "greenhouse:example";
const job = normalize(
  "greenhouse",
  "example",
  "Example",
  {
    title: "Software Engineer",
    id: 42,
    absolute_url: "https://example.org/jobs/42",
    location: { name: "Home based - EMEA" },
  },
  today,
);
test("work mode, role filter and deadline", () => {
  assert.equal(job.mode, "Remote");
  for (const title of [
    "ML Engineer",
    "AI Loop Engineer",
    "Full Stack Developer",
    "Research Engineer, NLP",
    "Junior Backend Engineer",
    "Software Engineering Intern",
  ])
    assert(matches(title), title);
  assert(!matches("Account Executive, AI"));
  assert.equal(
    normalize(
      "greenhouse",
      "example",
      "Example",
      { title: "Software Engineer", application_deadline: "2024-01-01" },
      today,
    ),
    undefined,
  );
  assert.throws(() =>
    normalize(
      "lever",
      "org",
      "Org",
      { id: 3, text: "AI Engineer", hostedUrl: "javascript:alert(1)" },
      today,
    ),
  );
  assert.equal(
    normalize(
      "ashby",
      "org",
      "Org",
      {
        id: 3,
        title: "AI Engineer",
        jobUrl: "https://example.org/3",
        workplaceType: "OnSite",
        location: "Berlin",
      },
      today,
    ).mode,
    "On-site",
  );
});
test("repeated runs, tracked URL variants, source failures, closings and reappearance", () => {
  const history = {};
  const first = merge(
    [],
    history,
    [
      {
        source,
        jobs: [
          job,
          job,
          { ...job, id: "mirror", url: job.url + "?utm_medium=email" },
        ],
      },
    ],
    today,
  );
  assert.equal(first.jobs.length, 1);
  assert.equal(first.added, 1);
  const tomorrow = "2026-12-14";
  const repeat = merge(
    first.jobs,
    history,
    [{ source, jobs: [job] }],
    tomorrow,
  );
  assert.equal(repeat.added, 0);
  assert.deepEqual(repeat.jobs, first.jobs);
  assert.deepEqual(
    merge(first.jobs, history, [{ source }], tomorrow).jobs,
    first.jobs,
  );
  assert.equal(
    merge(first.jobs, history, [{ source, jobs: [] }], tomorrow).jobs.length,
    0,
  );
  const again = merge([], history, [{ source, jobs: [job] }], tomorrow);
  assert.equal(again.added, 0);
  assert.equal(again.jobs[0].found, today);
});
