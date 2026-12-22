import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
function source(name) {
  const start = app.indexOf("  function " + name + "(");
  assert.ok(start >= 0, name);
  return app.slice(start, app.indexOf("\n  }", start) + 4);
}
let now = 1000;
let deadline;
const storage = Object.create({getItem(k){return this[k] || null},setItem(k,v){this[k]=v},removeItem(k){delete this[k]}});
const ctx = vm.createContext({crypto,localStorage:storage,Date:{now:()=>now},setTimeout(fn,delay){deadline=now+delay;return 1},clearTimeout(){},updateSyncStatusUI(){},isCloudApiConfigured:()=>true});
vm.runInContext(`let STORAGE_KEY='progress', userIdentity={userId:'a'}, ownPendingKey=null, progress={identity:userIdentity,q:1}, cloudProgressDirty=false,cloudProgressFirstDirtyAt=0,cloudProgressPushTimer=null,identityRegisteredInCloud=true;
${app.match(/const CLOUD_PROGRESS_DEBOUNCE_MS = [^;]+;/)[0]}
${app.match(/const CLOUD_PROGRESS_MAX_WAIT_MS = [^;]+;/)[0]}
${["checkpointProgress","pendingPrefix","pendingKeys","scheduleCloudProgressPush","activePollInterval"].map(source).join("\n")}
let simState={active:false}, currentMode='practice', CLOUD_POLL_INTERVAL_MS=90000;`,ctx);
const run=code=>vm.runInContext(code,ctx);
run("checkpointProgress();scheduleCloudProgressPush()");
assert.equal(deadline,121000);
const first=Object.keys(storage)[0];
now+=45000;run("progress.q=2; checkpointProgress();scheduleCloudProgressPush()");
assert.equal(deadline,166000);
now+=45000;run("scheduleCloudProgressPush()");
assert.equal(deadline,181000);
storage.removeItem(first);
assert.equal(JSON.parse(storage[Object.keys(storage)[0]]).q,2);
run("userIdentity={userId:'b'}");
assert.equal(run("pendingKeys().length"),0);
assert.equal(run("activePollInterval()"),180000);
assert.equal(run("currentMode='analytics';activePollInterval()"),90000);
console.log("Save deadlines, acknowledgement isolation and mode-specific polling passed.");