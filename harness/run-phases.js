#!/usr/bin/env node
'use strict';
/* run-phases.js — THE RIG (Phase 47). One command verifies a phase:
   every suite (testNN ascending, then sw-sim) run TWICE, the two
   runs diffed per suite (pass/fail counts + the FAIL labels), the
   index.html size pin checked, and one verdict block printed.
   Exit 0 only if every suite passed in BOTH runs, the runs are
   identical, and the pin holds. A failing suite is named, with
   its FAIL labels. This is the command future phase briefs mean
   by "run the rig."
   Usage: node harness/run-phases.js [suite ...]
          (no args = all suites; args filter by file or name) */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const HARNESS = __dirname;
const ROOT = path.join(HARNESS, '..');
const SITE = path.join(ROOT, 'docs'); /* Phase 49: the served tree */
const PIN = 535000;

function discover() {
  const tests = fs.readdirSync(HARNESS)
    .filter((f) => /^test\d+\.js$/.test(f))
    .sort((a, b) => parseInt(a.slice(4), 10) - parseInt(b.slice(4), 10));
  return tests.concat(['sw-sim.js']);
}

function runSuite(file) {
  const name = file.replace(/\.js$/, '');
  const r = spawnSync(process.execPath, [path.join(HARNESS, file)], {
    cwd: HARNESS, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
  });
  const out = (r.stdout || '') + (r.stderr || '');
  const m = new RegExp('^' + name + ': (\\d+) pass / (\\d+) fail', 'm').exec(out);
  const fails = [...out.matchAll(/^  FAIL: (.*)$/gm)].map((x) => x[1]);
  return {
    file, name,
    pass: m ? +m[1] : null,
    fail: m ? +m[2] : null,
    fails,
    exit: r.status,
    crashed: !m,
    tail: out.trim().split('\n').slice(-4).join('\n'),
  };
}

function sameRun(a, b) {
  return a.pass === b.pass && a.fail === b.fail
    && JSON.stringify(a.fails) === JSON.stringify(b.fails);
}

(() => {
  const wanted = process.argv.slice(2);
  let suites = discover();
  if (wanted.length) {
    suites = suites.filter((f) => wanted.includes(f) || wanted.includes(f.replace(/\.js$/, '')));
    if (!suites.length) { console.error('no suites matched: ' + wanted.join(', ')); process.exit(2); }
  }
  const shell = JSON.parse(fs.readFileSync(path.join(SITE, 'version.json'), 'utf8')).shell;
  const idxBytes = fs.statSync(path.join(SITE, 'index.html')).size;
  const pinOk = idxBytes <= PIN;

  console.log('THE RIG — running ' + suites.length + ' suites, twice each…');
  const run1 = [], run2 = [];
  for (const f of suites) { process.stdout.write('  run 1 · ' + f + ' … '); const r = runSuite(f); run1.push(r); console.log(r.crashed ? 'CRASHED' : r.pass + '/' + r.fail); }
  for (const f of suites) { process.stdout.write('  run 2 · ' + f + ' … '); const r = runSuite(f); run2.push(r); console.log(r.crashed ? 'CRASHED' : r.pass + '/' + r.fail); }

  const rows = [];
  let identical = true, anyFail = false;
  let totPass = 0, totFail = 0;
  for (let i = 0; i < suites.length; i++) {
    const a = run1[i], b = run2[i];
    const same = sameRun(a, b);
    if (!same) identical = false;
    if (a.crashed || b.crashed || a.fail > 0 || b.fail > 0 || a.exit !== 0 || b.exit !== 0) anyFail = true;
    totPass += a.pass || 0; totFail += a.fail || 0;
    rows.push({ a, b, same });
  }

  console.log('');
  console.log('════════════════════════════════════════════════════════════');
  console.log('THE RIG — VERDICT');
  console.log('shell (version.json): ' + shell + ' · index.html: ' + idxBytes.toLocaleString('en-US') + ' B (pin ' + PIN.toLocaleString('en-US') + ') — ' + (pinOk ? 'OK' : 'BROKEN'));
  console.log('────────────────────────────────────────────────────────────');
  console.log('suite        run 1      run 2      identical');
  for (const { a, b, same } of rows) {
    const fmt = (r) => (r.crashed ? 'CRASH' : r.pass + '/' + r.fail);
    console.log(a.name.padEnd(12) + ' ' + fmt(a).padEnd(10) + ' ' + fmt(b).padEnd(10) + ' ' + (same ? 'yes' : 'NO'));
  }
  console.log('────────────────────────────────────────────────────────────');
  console.log('totals (run 1): ' + totPass + ' pass / ' + totFail + ' fail across ' + suites.length + ' suites');
  console.log('runs identical: ' + (identical ? 'YES' : 'NO'));
  console.log('size pin: ' + (pinOk ? 'OK' : 'BROKEN'));
  const bad = rows.filter(({ a, b }) => a.crashed || b.crashed || a.fail > 0 || b.fail > 0 || a.exit !== 0 || b.exit !== 0);
  if (bad.length) {
    console.log('FAILING SUITES:');
    for (const { a, b } of bad) {
      console.log('  ✗ ' + a.name + ' (exit ' + a.exit + '/' + b.exit + ')');
      for (const f of [...new Set([...a.fails, ...b.fails])]) console.log('      FAIL: ' + f);
      if (a.crashed || b.crashed) { console.log('      (no summary line — the suite crashed; tail:)'); console.log('      ' + (a.crashed ? a : b).tail.replace(/\n/g, '\n      ')); }
    }
  }
  if (!identical) {
    console.log('NON-IDENTICAL RUNS:');
    for (const { a, b, same } of rows) if (!same) console.log('  ✗ ' + a.name + ': run 1 ' + a.pass + '/' + a.fail + ' vs run 2 ' + b.pass + '/' + b.fail);
  }
  const ok = !anyFail && identical && pinOk;
  console.log('VERDICT: ' + (ok ? 'PASS' : 'FAIL'));
  console.log('════════════════════════════════════════════════════════════');
  process.exit(ok ? 0 : 1);
})();
