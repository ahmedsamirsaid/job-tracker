import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const pg = new PGlite();
await pg.exec(`create role authenticated; create role anon; create schema auth;
create function auth.uid() returns uuid language sql as $$ select current_setting('app.uid')::uuid $$;`);
await pg.exec(readFileSync("team.sql", "utf8"));
await pg.exec("set role authenticated");
for (const id of [1, 2, 3]) {
  await pg.exec("set app.uid='00000000-0000-0000-0000-00000000000" + id + "'");
  const r = await pg.query(
    "update tracker set revision=revision+1 returning revision",
  );
  assert.equal(r.rows.length, id === 3 ? 0 : 1);
  assert.equal(
    (await pg.query("select * from tracker")).rows.length,
    id === 3 ? 0 : 1,
  );
}
await pg.exec("set role anon");
await assert.rejects(pg.query("select * from tracker"), /permission denied/);
await pg.close();
console.log("Access checks passed");
