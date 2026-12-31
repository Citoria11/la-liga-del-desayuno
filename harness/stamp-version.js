#!/usr/bin/env node
'use strict';
/* stamp-version.js — THE STAMPER (Phase 47). version.json is the
   ONLY place the shell number is written by hand; this script
   stamps it into the two baked faces of the trio: index.html's
   SHELL_VERSION and sw.js's CACHE name. campaign.json's changelog
   head is authored content (a phase writes its entry); the suites
   check that it agrees with version.json — the stamper never
   invents it.
   Usage: node harness/stamp-version.js [rootDir]
          (rootDir defaults to the docs/ site tree — Phase 49
          moved the served site there; the arg exists so the
          mechanism can be proven on a scratch copy)
   Idempotent: stamping the current number changes no bytes.
   Refuses (exit 1) if a pattern is missing or doubled. */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs'));
let vj;
try { vj = JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf8')); }
catch (e) { console.error('stamp-version: cannot read version.json under ' + ROOT); process.exit(1); }
const N = vj.shell;
if (!Number.isInteger(N) || N <= 0) { console.error('stamp-version: version.json shell is not a positive integer: ' + JSON.stringify(N)); process.exit(1); }

function stamp(rel, re, replacement, describe) {
  const p = path.join(ROOT, rel);
  const before = fs.readFileSync(p, 'utf8');
  const hits = (before.match(new RegExp(re.source, 'g')) || []).length;
  if (hits !== 1) { console.error('stamp-version: ' + rel + ': expected exactly 1 ' + describe + ', found ' + hits + ' — refusing to guess'); process.exit(1); }
  const after = before.replace(re, replacement);
  if (after !== before) fs.writeFileSync(p, after);
  console.log(rel + ': ' + describe + ' = ' + N + (after === before ? ' (already — no bytes changed)' : ' (stamped)'));
}

stamp('index.html', /const SHELL_VERSION=\d+;/, 'const SHELL_VERSION=' + N + ';', 'SHELL_VERSION');
stamp('sw.js', /const CACHE = 'liga-biblioteca-v\d+';/, "const CACHE = 'liga-biblioteca-v" + N + "';", 'CACHE');
/* Phase 52 (Split Step 1): the sign-in module carries a shell
   face of its own — AUTHX_SHELL in authx.js, stamped from the
   same number, so the split file can never drift a version
   behind the shell that loads it. */
stamp('authx.js', /const AUTHX_SHELL=\d+;/, 'const AUTHX_SHELL=' + N + ';', 'AUTHX_SHELL');
console.log('stamp-version: trio faces stamped from version.json (shell ' + N + ')');
