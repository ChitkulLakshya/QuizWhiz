// Runs the code in every developer question and compares it with the stored answer.
// Usage: node scripts/library/check-code.mjs   (needs node, python3 and bash)
import { execFile } from 'node:child_process';
import { availableParallelism } from 'node:os';
import ts from 'typescript';
import { readSkill, SKILLS } from './developer.mjs';

const run = (command, args) => new Promise((resolve) => execFile(command, args, { timeout: 20000 }, (error, out, err) => resolve({ out: out.trim(), err: err.trim(), failed: !!error })));

const SQL = `
import sqlite3, sys
db = sqlite3.connect(':memory:')
db.executescript(sys.argv[1])
print(', '.join(' '.join('NULL' if v is None else str(v) for v in row) for row in db.execute(sys.argv[2])))`;

const runners = {
  js: (c) => run('node', ['-e', c.text]),
  python: (c) => run('python3', ['-I', '-c', c.text]),
  bash: (c) => run('bash', ['-c', c.text]),
  sql: (c) => run('python3', ['-I', '-c', SQL, c.setup, c.text]),
};

/** Compiles in strict mode. The stored answer starts with Yes or No. */
function compiles(text) {
  const options = { strict: true, noEmit: true, target: ts.ScriptTarget.ES2022, lib: ['lib.es2022.d.ts', 'lib.dom.d.ts'], types: [] };
  const host = ts.createCompilerHost(options);
  const read = host.getSourceFile;
  host.getSourceFile = (name, ...rest) => (name === 'q.ts' ? ts.createSourceFile(name, `${text}\nexport {};`, ts.ScriptTarget.ES2022) : read(name, ...rest));
  const problems = ts.getPreEmitDiagnostics(ts.createProgram(['q.ts'], options, host));
  return problems.map((d) => ts.flattenDiagnosticMessageText(d.messageText, ' '));
}

const jobs = SKILLS.flatMap(readSkill).filter((q) => q.code?.run);
const failures = [];
const counts = {};
async function check(q) {
  const { language } = q.code;
  counts[language] = (counts[language] ?? 0) + 1;
  if (language === 'ts') {
    const problems = compiles(q.code.text);
    const expected = q.correct.startsWith('Yes');
    if (expected !== (problems.length === 0)) failures.push(`${q.question}\n  stored: ${q.correct}\n  compiler: ${problems.join('; ') || 'no errors'}`);
    else if (process.env.SHOW && problems.length) console.log(`${q.correct}\n  ${problems.join('; ')}`);
    return;
  }
  const { out, err } = await runners[language](q.code);
  const lines = out.split('\n');
  if (![out, lines.join(' '), lines.join(', then ')].includes(q.correct)) failures.push(`${q.question}\n  stored: ${q.correct}\n  printed: ${out || err}`);
}
await Promise.all(Array.from({ length: Math.min(8, availableParallelism()) }, async () => {
  for (let q = jobs.pop(); q; q = jobs.pop()) await check(q);
}));

console.log('Ran', JSON.stringify(counts));
if (failures.length) {
  console.error(`${failures.length} wrong:\n\n${failures.join('\n\n')}`);
  process.exit(1);
}
console.log('Every stored answer matches what the code does.');
