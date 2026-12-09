import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
test("verification uses local file hashing, a minimal POST payload and no public private assets",()=>{
 const js=read("verification.js"),html=read("verification.html");
 new vm.Script(js);
 assert(html.includes('permalink: /verification/'));assert(html.includes('name="robots" content="noindex, nofollow"'));
 assert(html.includes('name="referrer" content="no-referrer"'));assert(js.includes('crypto.subtle.digest("SHA-256",data)'));
 assert(js.includes('body:JSON.stringify(payload)'));assert(js.includes('credentials:"omit"'));assert(js.includes('history.replaceState'));
 assert(!js.includes("FormData"));assert(!js.includes("innerHTML"));assert(!html.includes("signature.png"));assert(!html.includes("cachet.png"));
});
