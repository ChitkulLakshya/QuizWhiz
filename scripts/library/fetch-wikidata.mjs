// Downloads the facts listed in subjects.mjs into the cache.
// Usage: node scripts/library/fetch-wikidata.mjs [subject ...]
// Without names it fetches everything that is not cached yet.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { CACHE, sleep } from './shared.mjs';
import { SUBJECTS } from './subjects.mjs';

const DIR = `${CACHE}/wikidata`;
const WORKERS = 3; // The service allows five queries at once per visitor.
const DEADLINE = Date.now() + Number(process.env.MAX_SECONDS ?? 3600) * 1000;
mkdirSync(DIR, { recursive: true });

async function query(sparql) {
  let problem;
  for (let attempt = 0; attempt < 4; attempt++) {
    if (Date.now() > DEADLINE) throw new Error('out of time');
    try {
      const res = await fetch('https://query.wikidata.org/sparql', {
        method: 'POST',
        headers: { 'User-Agent': 'QuizLibraryBuilder/1.0 (offline question builder)', Accept: 'application/sparql-results+json' },
        body: new URLSearchParams({ query: sparql }),
        signal: AbortSignal.timeout(65_000),
      });
      // Some labels contain stray control characters, which JSON.parse refuses.
      if (res.ok) return JSON.parse((await res.text()).replace(/[\u0000-\u001f]/g, ' ')).results.bindings;
      problem = `HTTP ${res.status}`;
      await sleep((Number(res.headers.get('retry-after')) || 3 * (attempt + 1)) * 1000);
    } catch (error) {
      problem = error.message;
      await sleep(3000);
    }
  }
  throw new Error(problem);
}

const id = (binding) => binding.value.replace('http://www.wikidata.org/entity/', '');
const chunks = (list, size) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));

async function collect(name) {
  const { where, min, props } = SUBJECTS[name];
  const rows = await query(`SELECT DISTINCT ?x ?s WHERE { ${where} ?x wikibase:sitelinks ?s. FILTER(?s >= ${min}) }`);
  const items = Object.fromEntries(rows.map((r) => [id(r.x), { s: Number(r.s.value), facts: {} }]));

  const claims = props.map((p) => `("${p}" wdt:${p})`).join(' ');
  for (const part of chunks(Object.keys(items), 200)) {
    const facts = await query(`SELECT ?x ?p ?v WHERE { VALUES ?x { ${part.map((q) => `wd:${q}`).join(' ')} } VALUES (?p ?d) { ${claims} } ?x ?d ?v. }`);
    for (const { x, p, v } of facts) {
      if (v.type === 'bnode' || v.value.includes('/.well-known/genid/')) continue;
      (items[id(x)].facts[p.value] ??= []).push(id(v));
    }
  }

  // Player records are often edited by fans. Memberships with a start date are far more reliable.
  if (props.includes('P54')) {
    for (const part of chunks(Object.keys(items), 200)) {
      const spells = await query(`SELECT ?x ?v (MIN(YEAR(?from)) AS ?y) WHERE { VALUES ?x { ${part.map((q) => `wd:${q}`).join(' ')} } ?x p:P54 ?m. ?m ps:P54 ?v; pq:P580 ?from. } GROUP BY ?x ?v`);
      for (const { x, v, y } of spells) if (Number(y?.value) <= 2025) (items[id(x)].facts.dated ??= []).push(id(v));
    }
  }

  // Names for the subjects and for everything their facts mention.
  const mentioned = Object.values(items).flatMap((i) => Object.values(i.facts).flat()).filter((v) => /^Q\d+$/.test(v));
  const names = {};
  for (const part of chunks([...new Set([...Object.keys(items), ...mentioned])], 400)) {
    const labels = await query(`SELECT ?x ?s ?en ?any ?wiki WHERE { VALUES ?x { ${part.map((q) => `wd:${q}`).join(' ')} } ?x wikibase:sitelinks ?s.
      OPTIONAL { ?x rdfs:label ?en FILTER(LANG(?en) = "en") } OPTIONAL { ?x rdfs:label ?any FILTER(LANG(?any) = "mul") }
      OPTIONAL { ?page schema:about ?x; schema:isPartOf <https://en.wikipedia.org/>; schema:name ?wiki } }`);
    for (const { x, s, en, any, wiki } of labels) {
      const label = en?.value ?? any?.value ?? wiki?.value.replace(/ \(.*\)$/, '');
      if (label) names[id(x)] = [label, Number(s.value)];
    }
  }
  writeFileSync(`${DIR}/${name}.json`, JSON.stringify({ items, names }));
  return `${name}: ${Object.keys(items).length} subjects`;
}

const wanted = process.argv.slice(2);
const queue = wanted.length ? wanted : Object.keys(SUBJECTS).filter((n) => !existsSync(`${DIR}/${n}.json`));
await Promise.all(Array.from({ length: WORKERS }, async () => {
  for (let name; (name = queue.shift()); ) {
    if (Date.now() > DEADLINE) return;
    try { console.log(await collect(name)); } catch (error) { console.log(`${name}: FAILED ${error.message}`); }
  }
}));
