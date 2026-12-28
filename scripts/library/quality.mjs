// Automatic checks. A question that fails any of them is never published.

const simplified = new Map();
const simplify = (s) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, ' ').trim();
/** Lower case, no accents or punctuation: "Pokémon: 4Ever" becomes "pokemon 4ever". */
export function plain(s) {
  if (!simplified.has(s)) simplified.set(s, simplify(s));
  return simplified.get(s);
}

/** One name inside the other ("Naruto" and "Naruto: Shippuden") makes two answers arguable. */
export function overlaps(a, b) {
  const [x, y] = [plain(a), plain(b)];
  return x === y || ` ${x} `.includes(` ${y} `) || ` ${y} `.includes(` ${x} `);
}

const COMMON = new Set('about after another before between called city club company country first from game games group have into king last league life national north over part played player prince queen saint series south state story that their them they this united university west what when where which with world'.split(' '));
const words = (s) => plain(s).split(' ').filter((w) => w.length >= 4 && !COMMON.has(w));

/** True if the question contains a word that only the right answer shares. */
export function givesAway(question, correct, wrong) {
  const spoken = ` ${plain(question)} `;
  const joined = plain(correct).replace(/ /g, '');
  if (joined.length >= 6 && plain(question).replace(/ /g, '').includes(joined) && !wrong.every((w) => spoken.includes(plain(w)))) return true; // "DuckDuckGo" by "Duck Duck Go"
  if (spoken.includes(` ${plain(correct)} `) && !wrong.every((w) => spoken.includes(` ${plain(w)} `))) return true;
  const asked = new Set(words(question));
  const inQuestion = (option) => words(option).some((w) => asked.has(w) || [...asked].some((a) => a.length > 4 && w.length > 4 && (a.startsWith(w) || w.startsWith(a))));
  return inQuestion(correct) && !wrong.every(inQuestion);
}

const UNSUITABLE = /\b(hentai|porn\w*|erotic\w*|sex\w*|rape\w*|genocide|holocaust|suicide|nazi\w*|hitler|slur|incest|masturbat\w*|vagina\w*|penis\w*|nigg\w*|fuck\w*|shit\w*|cunt|bitch\w*|massacre|terroris\w*|orgasm\w*|orgy|whore\w*)\b/i;
/** Letters outside the Latin alphabet mean the English name is missing. */
const FOREIGN = /[\u0370-\u1cff\u2e80-\uffdc]/;

const CODE = /\n```\w+\n([\s\S]*?)\n```$/;

/** Returns the reason a question must not be published, or null if it is fine. */
export function problemWith({ question, correct, wrong }, { generated = false } = {}) {
  const options = [correct, ...wrong];
  const trueFalse = options.length === 2 && options.every((o) => /^(true|false)$/i.test(o));
  if (!question?.trim() || options.some((o) => typeof o !== 'string' || !o.trim())) return 'empty';
  if (options.length !== 4 && !trueFalse) return 'option count';
  if (new Set(options.map((o) => o.trim().toLowerCase())).size !== options.length) return 'repeated option';
  const code = question.match(CODE)?.[1].split('\n') ?? [];
  if (code.length > 10 || code.some((line) => line.length > 48)) return 'too much code';
  if (question.replace(CODE, '').length > 260 || options.some((o) => o.length > 110)) return 'too long';
  if (options.some((o) => /^Q\d+$/.test(o)) || /\bQ\d{3,}\b/.test(question)) return 'missing name';
  if (UNSUITABLE.test([question, ...options].join(' '))) return 'unsuitable';
  if (!generated) return null;
  if (FOREIGN.test([question, ...options].join(' '))) return 'missing name';
  if (options.some((a, i) => options.some((b, j) => i < j && overlaps(a, b)))) return 'overlapping options';
  if (givesAway(question, correct, wrong)) return 'gives the answer away';
  return null;
}
