// Keep the generated copy next to the private workbook, outside dist.
import { readFileSync, writeFileSync } from "node:fs";
const workbook = readFileSync("Job tracker.xlsx").toString("base64");
writeFileSync(
  "Open-Jobflow.private.html",
  `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Open Jobflow</title>
<style>body{font:17px/1.6 system-ui;color:#182135;max-width:480px;margin:12vh auto;padding:24px;background:#fafbfe}button{font:inherit;background:#5056db;color:white;border:0;border-radius:10px;padding:12px 20px;cursor:pointer}</style>
<h1>Jobflow</h1><p>Start with Job tracker.xlsx or reopen your saved board on this browser. Your edits stay on this device.</p>
<button>Open my tracker ↗</button><p>This file contains your workbook. Keep it private.</p>
<script>
const site="https://ahmedsamirsaid.github.io/job-tracker/";
document.querySelector("button").onclick=()=>{
const nonce=crypto.randomUUID();
const target=window.open(site+"#launch="+nonce,"_blank");
if(!target)return alert("Allow this file to open a new tab and try again.");
function receive(e){
if(e.origin!==new URL(site).origin||e.source!==target||e.data!==nonce)return;
window.removeEventListener("message",receive);
target.postMessage({nonce,workbook:"${workbook}"},new URL(site).origin)
}
window.addEventListener("message",receive)
}
</script>`,
  { mode: 0o600 },
);
