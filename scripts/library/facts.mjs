// Turns cached Wikidata facts into questions.
import { readFileSync } from 'node:fs';
import { CACHE } from './shared.mjs';
import { overlaps, plain, problemWith } from './quality.mjs';

/** Same facts in, same library out: rebuilding must not reshuffle everything. */
export function seeded(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) + 0x6d2b79f5 | 0;
    let t = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((t ^= t >>> 16) >>> 0) / 4294967296;
  };
}
export function shuffled(list, random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Works still to come have dates and casts that can change. */
const LAST_YEAR = 2025;

const uniqueBy = (list, key) => [...new Map(list.map((x) => [key(x), x])).values()];
/** "-0043-03-15T00:00:00Z" and "1992-07-25T00:00:00Z" to a year. */
const yearOf = (date) => Number(/^([+-]?\d+)-\d\d-\d\dT/.exec(date)?.[1] ?? NaN);

export class Subject {
  constructor(id, name, fame, facts, names) {
    Object.assign(this, { id, name, fame, facts, names });
  }
  /** Named values of the given properties, best known first, without repeats. */
  values(...props) {
    const key = props.join();
    this.cache ??= {};
    return (this.cache[key] ??= this.lookUp(props));
  }
  lookUp(props) {
    const found = props.flatMap((p) => this.facts[p] ?? []).filter((v) => this.names[v]);
    return uniqueBy(found.map((v) => ({ id: v, name: this.names[v][0], fame: this.names[v][1], era: null })), (v) => plain(v.name)).sort((a, b) => b.fame - a.fame);
  }
  /** False when a value has no usable name: the list of true answers is then incomplete. */
  complete(...props) {
    return props.flatMap((p) => this.facts[p] ?? []).every((v) => this.names[v]);
  }
  /** The year, but only if every recorded date agrees on it. */
  year(...props) {
    const years = new Set(props.flatMap((p) => this.facts[p] ?? []).map(yearOf));
    const [only] = years;
    return years.size === 1 && Number.isFinite(only) ? only : null;
  }
  /** Earliest recorded year. Good enough to place something in an era. */
  era(...props) {
    const years = props.flatMap((p) => this.facts[p] ?? []).map(yearOf).filter(Number.isFinite);
    return years.length ? Math.min(...years) : null;
  }
}

export function load(...files) {
  const all = files.flatMap((file) => {
    const { items, names } = JSON.parse(readFileSync(`${CACHE}/wikidata/${file}.json`, 'utf8'));
    return Object.entries(items).filter(([id]) => names[id]).map(([id, { s, facts }]) => new Subject(id, names[id][0], s, facts, names));
  });
  return uniqueBy(all, (x) => x.id);
}

/** Two subjects with the same name can't be told apart in a question. */
export function distinctNames(subjects) {
  const count = new Map();
  for (const s of subjects) count.set(plain(s.name), (count.get(plain(s.name)) ?? 0) + 1);
  return subjects.filter((s) => count.get(plain(s.name)) === 1);
}

export class Topic {
  constructor(id) {
    this.id = id;
    this.random = seeded(id);
    /** Name to continent, so that a question about Peru offers South American answers. */
    this.zones = new Map();
    this.questions = [];
    this.rejected = {};
  }

  /** Picks believable wrong answers: similar era and similar fame. */
  pickWrong(pool, correct, truths, n = 3) {
    const few = pool.length <= 500 ? pool : Array.from({ length: 500 }, () => pool[Math.floor(this.random() * pool.length)]);
    const era = (c) => (typeof c.era === 'number' ? c.era : null); // Subjects also have an era() method.
    const at = era(correct);
    const zone = this.zones.get(correct.name);
    const distance = (c) => Math.abs((era(c) ?? at ?? 0) - (at ?? era(c) ?? 0)) / 12 + Math.abs(Math.log((c.fame + 5) / (correct.fame + 5))) * 1.5 + ((era(c) === null) !== (at === null) ? 2 : 0) + (zone && this.zones.get(c.name) !== zone ? 2 : 0) + this.random() * 1.5;
    const ranked = few.map((c) => [distance(c), c]).sort((a, b) => a[0] - b[0]);
    const out = [];
    for (const [, c] of ranked) {
      if (![...out, ...truths].some((o) => overlaps(o.name, c.name))) out.push(c);
      if (out.length === n) return out;
    }
    return null;
  }

  add(kind, fame, question, correct, wrong, why, harder = 0) {
    if (!wrong) return this.reject('too few wrong answers');
    question = question.replace(/([!?])\?$/, '$1');
    why = why?.replace(/([.!?])\.$/, '$1');
    const draft = { question, correct: String(correct), wrong: wrong.map(String), why, kind, fame, harder };
    const problem = problemWith(draft, { generated: true });
    if (problem) return this.reject(problem);
    this.questions.push(draft);
  }
  reject(reason) { this.rejected[reason] = (this.rejected[reason] ?? 0) + 1; }

  /** "Who directed Jaws?" One question per subject. */
  about(subjects, { kind, props, ask, why, pool, only = false, keep = () => true, era = [], harder = 0, per = 1, maxUses = Infinity, minUses = 1, sure, partners = false }) {
    const values = (s) => s.values(...props).filter(keep);
    const every = pool ?? this.valuePool(subjects, props, keep, era).filter((v) => v.uses <= maxUses);
    // Wrong answers seen twice or more are regulars of the field, not one-off cameos.
    const regulars = every.filter((v) => v.uses >= minUses);
    const options = regulars.length >= 40 ? regulars : every;
    if (options.length < 6) return; // The same few wrong answers every time.
    // Records often name one of a duo. Someone who has worked with the right answer elsewhere may be right here too.
    const team = new Map();
    if (partners) for (const s of subjects) {
      const names = values(s);
      for (const a of names) for (const b of names) if (a !== b) (team.get(a.id) ?? team.set(a.id, new Map()).get(a.id)).set(b.id, b);
    }
    for (const s of distinctNames(subjects)) {
      const truths = sure ? values(s).filter(sure(s)) : values(s);
      if (!truths.length || (era.length && s.era(...era) > LAST_YEAR)) continue;
      if (only && (truths.length !== 1 || !s.complete(...props))) { this.reject('more than one answer'); continue; }
      const others = s.values(...props);
      for (const correct of truths.slice(0, per)) {
        const target = { ...correct, era: era.length ? s.era(...era) : null };
        this.add(kind, s.fame, ask(s, correct), correct.name, this.pickWrong(options, target, [...others, ...others.flatMap((o) => [...(team.get(o.id)?.values() ?? [])])])?.map((w) => w.name), why?.(s, correct), harder);
      }
    }
  }

  /** "Which of these films did Spielberg direct?" Up to `per` questions per value. */
  from(subjects, { kind, props, ask, why, keep = () => true, era = [], per = 3, harder = 0, kin = [], maxUses = Infinity, only = false, sure }) {
    const known = distinctNames(subjects).filter((s) => !(era.length && s.era(...era) > LAST_YEAR) && s.values(...props).length && s.complete(...props) && (!only || s.values(...props).length === 1))
      .map((s) => ({ name: s.name, fame: s.fame, era: era.length ? s.era(...era) : null, s, truths: new Set(s.values(...props).map((v) => plain(v.name))) }));
    const byValue = new Map();
    for (const k of known) for (const v of k.s.values(...props).filter(keep)) {
      if (!byValue.has(plain(v.name))) byValue.set(plain(v.name), { v, items: [] });
      byValue.get(plain(v.name)).items.push(k);
    }
    for (const [key, { v, items }] of byValue) {
      if (items.length > maxUses) continue;
      const others = known.filter((k) => !k.truths.has(key) && !(kin.length && k.s.values(...props, ...kin).some((x) => overlaps(x.name, v.name))));
      for (const right of items.filter((k) => !sure || sure(k.s)(v)).sort((a, b) => b.fame - a.fame).slice(0, per)) {
        this.add(kind, Math.min(right.fame, v.fame), ask(v), right.name, this.pickWrong(kin.length ? others.filter((k) => !this.related(k.s, right.s, kin)) : others, right, items)?.map((w) => w.name), why?.(right.s, v), harder);
      }
    }
  }

  /** Characters from the same world often share more appearances than the record lists. */
  related(a, b, kin) {
    const mine = new Set(kin.flatMap((p) => a.facts[p] ?? []));
    return kin.flatMap((p) => b.facts[p] ?? []).some((v) => mine.has(v));
  }

  /** "In which year did ...?" Only for subjects whose recorded dates agree. */
  year(subjects, { kind, props, ask, why, harder = 0.15, max = LAST_YEAR }) {
    for (const s of distinctNames(subjects)) {
      const year = s.year(...props);
      if (year === null || year < 1000 || year > LAST_YEAR) continue;
      const step = year > 1950 ? 1 : year > 1700 ? 4 : 12;
      const gaps = shuffled([-7, -5, -4, -3, -2, 2, 3, 4, 5, 7], this.random).map((g) => year + g * step).filter((y) => y <= max);
      this.add(kind, s.fame, ask(s), year, gaps.slice(0, 3), why?.(s, year), harder);
    }
  }

  /** "Which of these came first?" The right answer is clearly the earliest. */
  first(subjects, { kind, props, ask, why, gap, count, spread = gap * 12, harder = 0 }) {
    const dated = distinctNames(subjects).map((s) => ({ name: s.name, fame: s.fame, year: s.year(...props) })).filter((s) => s.year !== null && s.year <= LAST_YEAR);
    for (const right of shuffled(dated, this.random).slice(0, count * 2)) {
      const later = dated.filter((d) => d.year >= right.year + gap && d.year <= right.year + spread);
      const wrong = this.pickWrong(later, right, [right]);
      if (wrong) this.add(kind, Math.min(right.fame, ...wrong.map((w) => w.fame)), ask, right.name, wrong.map((w) => w.name), why([right, ...wrong].sort((a, b) => a.year - b.year)), harder);
    }
  }

  valuePool(subjects, props, keep, era) {
    const seen = new Map();
    for (const s of subjects) for (const v of s.values(...props).filter(keep)) {
      const entry = seen.get(plain(v.name)) ?? { ...v, eras: [], uses: 0 };
      entry.uses++;
      const e = era.length ? s.era(...era) : null;
      if (e !== null) entry.eras.push(e);
      seen.set(plain(v.name), entry);
    }
    return [...seen.values()].map(({ eras, ...v }) => ({ ...v, era: eras.length ? eras.reduce((a, b) => a + b) / eras.length : null }));
  }
}
