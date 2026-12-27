// The questions each topic asks. Every recipe avoids facts that change
// ("current club", "most goals"), because the library is rebuilt by hand.
import { Topic, load, shuffled } from './facts.mjs';
import { plain } from './quality.mjs';

const and = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0]);
const timeline = (items) => `${items.map((i) => `${i.name} (${i.year < 0 ? `${-i.year} BC` : i.year})`).join(', ')}.`;
/** "the United States", but "France". */
const THE = /^(United|Netherlands|Philippines|Bahamas|Gambia|Maldives|Czech Republic|Dominican Republic|Democratic Republic|Republic|Soviet Union|Ottoman|Roman Empire|Russian Empire|Kingdom|People's|Central African|Marshall|Solomon|Comoros|Seychelles|Federated)/;
const the = (name) => (THE.test(name) ? `the ${name}` : name);

/* ---------- Places people come from ---------- */

const OFFICIAL = { "People's Republic of China": 'China', 'Republic of Ireland': 'Ireland', 'United States of America': 'United States', 'Kingdom of the Netherlands': 'Netherlands', Korea: 'South Korea' };
/** No official capital, a move under way, or several capitals. */
const CAPITAL_UNCLEAR = /^(Nauru|Equatorial Guinea|South Africa|Bolivia|Eswatini|Sri Lanka)$/;
const HOME_NATIONS = ['United Kingdom', 'England', 'Scotland', 'Wales', 'Northern Ireland', 'Great Britain'];
/** Disputed places: whichever answer we mark as right, someone is told they are wrong. */
const DISPUTED = /^(Israel|Palestine|State of Palestine|Taiwan|Kosovo|Western Sahara|Jerusalem|Crimea|Sevastopol|Simferopol|Donetsk|Luhansk|Mariupol|Kherson|Melitopol|Northern Cyprus|Abkhazia|South Ossetia|Transnistria|Golan.*|Kashmir.*|Srinagar|Gaza.*|Hebron|Bethlehem|Hong Kong|Macau|Somaliland|Temple Mount|Western Wall|Dome of the Rock|Al-Aqsa.*|Church of the Holy Sepulchre)$/;

const tidyCountries = (subjects) => subjects.map((s) => {
  for (const [id, entry] of Object.entries(s.names)) if (OFFICIAL[entry[0]]) s.names[id] = [OFFICIAL[entry[0]], entry[1]];
  s.name = OFFICIAL[s.name] ?? s.name;
  delete s.cache; // Names changed.
  return s;
});
const world = tidyCountries(load('country')).filter((c) => !/empire|soviet|yugoslavia|czechoslovakia|kingdom of (?!the)|east germany|west germany|union of|republic of texas|confederat|commonwealth$/i.test(c.name));
const ZONES = new Map(world.flatMap((c) => {
  const continent = c.facts.P30?.[0];
  return [[c.name, continent], ...c.values('P36', 'P610').map((v) => [v.name, continent])];
}));
for (const name of HOME_NATIONS) ZONES.set(name, ZONES.get('France'));
const countryNames = new Set([...world.map((c) => plain(OFFICIAL[c.name] ?? c.name)), ...HOME_NATIONS.map(plain)]);
const isCountry = (v) => countryNames.has(plain(v.name)) && !DISPUTED.test(v.name);

/** Rappers, actors and dukes who once played are not what anyone expects in a sports quiz. */
const SIDELINE = /rapper|singer|comedian|songwriter|record producer|lawyer|barrister|aristocrat|monarch|peer|military|association football player|association football manager/i;
const athletes = (file, { since = 1890, allow = /$^/ } = {}) => load(file).filter((p) => p.era('P569') >= since && !p.values('P106').some((j) => (SIDELINE.test(j.name) && !allow.test(j.name)) || (/politician|writer|actor/.test(j.name) && p.era('P569') < 1945)));

/** Foods claimed by several countries, or by none, and a few that Wikidata has wrong. */
const UNSETTLED_FOOD = new Set('club sandwich|california roll|sujuk|ugali|grass jelly|roast beef|chili|laksa|lemang|noodles?|caesar salad|simit|pancake|waffle|ketupat|shish kebab|shashlik|falooda|kofta|agar|popcorn|tomato juice|salty licorice|ice cream cone|pastırma|onion ring|shrimp paste|sugarcane juice|palm wine|rakia|slivovitz|tomato sauce|bloody mary|budweiser|ramen|khichri|fries|potato chip|moussaka|curry|ice wine|stew|wrap|pastrami|corned beef|edamame|chicken tikka|pavlova|marshmallow|egg tart|toffee|custard|cracker|khash|feijoada|liptauer|joshpara|güveç|keşkek|mustard|marmalade|shark fin soup|butter tea|baba ghanoush|matzah|parfait|cheesecake|rock candy|soy milk|chocolate brownie|gelatin dessert|halušky|sugarloaf|boza|latte|root beer|kifli|sherbet|ice pop|pisco|pisco sour|sauce|chutney|yellow tea|koi|coleslaw|candy cane|cola|chateaubriand steak|rc cola|sultana|punch|sponge cake|stout|schnapps|blood orange|rice milk|roti|meze|tulumba|basbousa|mayonnaise|blue cheese|macaroon|crouton|shakshuka|hamburger|meatloaf|kashkaval|menemen|tzatziki|omelette|snail|soup|bread|tea|coffee|beer|wine|cheese|butter|yogurt|pie|cake|cookie|dumpling|sausage|salad|sandwich|pudding|ice cream|chocolate|hummus|falafel|baklava|shawarma|borscht|kebab|doner kebab|meatball|jollof rice|dolma|tabbouleh|french fries|croissant|whisky|whiskey|vodka|fufu|koshari|kaymak|manti|samsa|pâté|mousse|gratin|vinaigrette|barbecue sauce|baked potato|garlic bread|cantal|breadstick|fried rice|fried ice cream|stollen|nutmeg|kheer|puri|cream cheese|frozen yogurt|milkshake|banana bread|macaroni|macaroni and cheese|soy sauce|spring roll|seitan|soda bread|matcha|kombucha|curaçao|absinthe|appenzeller cheese|rosogolla|barfi|laddu|granola|muffin|pepperoni|bourbon|ghee|biltong|bobotie|fanta cake|bear brand|mcflurry|nestea|loco moco|sorrel soup|kompot'.split('|'));

/** A record with undated clubs is usually missing others too, so those players take no part in questions about clubs. */
const dated = (s) => (v) => (s.facts.dated ?? []).includes(v.id);
const tidyCareer = (p) => { const clubs = p.values('P54').filter(isClub); return clubs.length > 0 && clubs.every(dated(p)); };

/** Players: the country they represent. Skipped when the record lists more than one. */
function countryOfPlayer(topic, players, sport, noun) {
  const cleaned = tidyCountries(players).filter((p) => {
    const team = p.values('P1532');
    const from = team.length ? team : p.values('P27');
    p.facts.home = team.length ? p.facts.P1532 : p.facts.P27;
    return from.length === 1 && isCountry(from[0]);
  });
  // "United Kingdom" and "England" could both be right.
  const settled = cleaned.filter((p) => !['United Kingdom', 'Great Britain'].includes(p.values('home')[0].name));
  topic.about(settled, { kind: 'country', props: ['home'], only: true, era: ['P569'], keep: isCountry, ask: (s) => `Which country is the ${noun} ${s.name} from?`, why: (s, v) => `${s.name} comes from ${the(v.name)}.` });
  topic.from(settled, { kind: 'from', props: ['home'], era: ['P569'], per: 6, keep: isCountry, ask: (v) => `Which of these ${noun}s is from ${the(v.name)}?`, why: (s, v) => `${s.name} comes from ${the(v.name)}.` });
  const born = players.filter((p) => p.year('P569'));
  topic.first(born, { kind: 'older', props: ['P569'], gap: 6, spread: 45, count: Math.round(born.length / 3), harder: 0.1, ask: `Which of these ${noun}s was born first?`, why: timeline });
}

const isClub = (v) => !/^selecci|^équipe|national|under[- ]?\d|\bU-?\d\d\b|olympic|\bB$|\bII$|\bC$|reserves|castilla|academy|youth|juvenil|amateur|all-star|select|women|college|university|high school|basketball$/i.test(v.name);

/* ---------- Screen ---------- */

function films(topic, list, { cast = 2, reverse = 4, order = 150 } = {}) {
  const titled = (s) => { const y = s.era('P577'); return `${s.name}${y ? ` (${y})` : ''}`; };
  const era = ['P577'];
  topic.about(list, { kind: 'director', props: ['P57'], era, ask: (s) => `Who directed ${titled(s)}?`, why: (s) => `${titled(s)} was directed by ${and(s.values('P57').map((v) => v.name))}.` });
  topic.from(list, { kind: 'directed', props: ['P57'], era, per: reverse, ask: (v) => `Which of these films did ${v.name} direct?`, why: (s, v) => `${v.name} directed ${titled(s)}.` });
  topic.about(list, { kind: 'cast', props: ['P161'], minUses: 2, era, per: cast, ask: (s) => `Which of these people appears in ${titled(s)}?`, why: (s, v) => `${v.name} is in the cast of ${titled(s)}.` });
  topic.from(list, { kind: 'appeared', props: ['P161'], era, per: 2, keep: (v) => v.fame >= 60, ask: (v) => `Which of these films features ${v.name}?`, why: (s, v) => `${v.name} is in the cast of ${titled(s)}.` });
  topic.about(list, { kind: 'composer', props: ['P86'], minUses: 2, era, harder: 0.35, ask: (s) => `Who composed the music for ${titled(s)}?`, why: (s, v) => `${v.name} composed the music for ${titled(s)}.` });
  topic.year(list, { kind: 'year', props: ['P577'], ask: (s) => `In which year was the film ${s.name} released?`, why: (s, y) => `${s.name} was released in ${y}.` });
  topic.first(list, { kind: 'first', props: ['P577'], gap: 2, spread: 30, count: order, ask: 'Which of these films came out first?', why: timeline });
}

function heroes(topic, list, publisher) {
  topic.about(list, { kind: 'performer', props: ['P175'], maxUses: 2, ask: (s) => `Who has played or voiced ${s.name}?`, why: (s, v) => `${v.name} is one of the performers who has played or voiced ${s.name}.` });
  topic.from(list, { kind: 'played', props: ['P175'], per: 1, maxUses: 2, keep: (v) => v.fame >= 25, ask: (v) => `Which of these characters has ${v.name} played or voiced?`, why: (s, v) => `${v.name} has played or voiced ${s.name}.` });
  topic.about(list, { kind: 'creator', props: ['P170'], partners: true, harder: 0.3, keep: (v) => !/comics|marvel|studio/i.test(v.name), ask: (s) => `Who helped create ${s.name} for ${publisher} Comics?`, why: (s) => `${s.name} was created by ${and(s.values('P170').map((v) => v.name))}.` });
  topic.about(list, { kind: 'debut', props: ['P4584'], only: true, keep: (v) => /#\d/.test(v.name), harder: 0.45, ask: (s) => `In which comic did ${s.name} first appear?`, why: (s, v) => `${s.name} first appeared in ${v.name}.` });
  topic.about(list, { kind: 'father', props: ['P22'], only: true, harder: 0.2, ask: (s) => `Who is the father of ${s.name}?`, why: (s, v) => `${v.name} is the father of ${s.name}.` });
  topic.about(list, { kind: 'mother', props: ['P25'], only: true, harder: 0.25, ask: (s) => `Who is the mother of ${s.name}?`, why: (s, v) => `${v.name} is the mother of ${s.name}.` });
}

/** "Which of these belongs to DC?" with three characters from the other publisher. */
function sides(topic, own, other, publisher, rival, count) {
  const taken = new Set(other.map((c) => plain(c.name)));
  const mine = own.filter((c) => !taken.has(plain(c.name)));
  const theirs = other.filter((c) => !new Set(own.map((x) => plain(x.name))).has(plain(c.name)));
  for (const c of mine.sort((a, b) => b.fame - a.fame).slice(0, count)) {
    const line = shuffled(theirs.filter((x) => x.fame >= 14), topic.random).slice(0, 12);
    topic.add('side', c.fame, `Which of these belongs to ${publisher}, not ${rival}?`, c.name, topic.pickWrong(line, c, own)?.map((w) => w.name), `${c.name} belongs to ${publisher}. The others belong to ${rival}.`, -0.1);
  }
}

const marvelHeroes = load('marvelCharacter');
const dcHeroes = load('dcCharacter');

/** Almost anyone may turn up in these, so "who appears in it" has no safe wrong answers. */
const CROSSOVER = /smash|kingdom hearts|kart|party|heroes|all-?stars|legends|versus|\bvs\b|ultimate|battle|infinite|alliance|arena|fighter|jump|lego|disney|sesame|simpsons|family guy|south park|robot chicken|fortnite|olympic|house of mouse|ralph|super mario (odyssey|maker)|bug's life/i;
const superheroes = new Set([...marvelHeroes, ...dcHeroes].map((c) => plain(c.name)));

/** `works` are the only answers allowed: a character's record also lists cameos in other media. */
function appearsIn(topic, characters, works, what, min = 1) {
  // Compare records, not titles: a Star Trek episode is also called "Twilight".
  const allowed = new Set(works.map((w) => w.id));
  const keep = (v) => allowed.has(v.id) && !CROSSOVER.test(v.name);
  const list = characters.filter((c) => !superheroes.has(plain(c.name)) && c.values('P1441').some(keep));
  topic.about(list, { kind: 'home', props: ['P1441'], keep, ask: (s) => `Which ${what} features the character ${s.name}?`, why: (s, v) => `${s.name} is a character in ${v.name}.` });
  topic.from(list, { kind: 'who', props: ['P1441'], per: 3, kin: ['P1080', 'P179', 'P8345', 'P170'], keep: (v) => keep(v) && v.fame >= min, ask: (v) => `Which of these characters appears in ${v.name}?`, why: (s, v) => `${s.name} is a character in ${v.name}.` });
}

const BRANDS = ['Alfa Romeo', 'Aston Martin', 'Audi', 'Bentley', 'BMW', 'Bugatti', 'Buick', 'BYD', 'Cadillac', 'Chevrolet', 'Chrysler', 'Citroën', 'Dacia', 'Daewoo', 'Daihatsu', 'Dodge', 'Ferrari', 'Fiat', 'Ford', 'Honda', 'Hyundai', 'Infiniti', 'Isuzu', 'Jaguar', 'Jeep', 'Kia', 'Koenigsegg', 'Lada', 'Lamborghini', 'Lancia', 'Land Rover', 'Lexus', 'Lincoln', 'Lotus', 'Maserati', 'Mazda', 'McLaren', 'Mercedes-Benz', 'Mini', 'Mitsubishi', 'Nissan', 'Opel', 'Pagani', 'Peugeot', 'Plymouth', 'Pontiac', 'Porsche', 'Renault', 'Rolls-Royce', 'Saab', 'SEAT', 'Škoda', 'Subaru', 'Suzuki', 'Tata', 'Tesla', 'Toyota', 'Triumph', 'Vauxhall', 'Volkswagen', 'Volvo'];

/** The same car is often sold under both badges. */
const SISTERS = [['Opel', 'Vauxhall', 'Buick'], ['Daewoo', 'Chevrolet', 'Opel', 'Suzuki', 'Pontiac'], ['Chrysler', 'Dodge', 'Plymouth', 'Jeep', 'Mitsubishi', 'Lancia'], ['Toyota', 'Lexus', 'Daihatsu', 'Subaru'], ['Nissan', 'Infiniti', 'Mitsubishi'], ['Fiat', 'Lancia', 'Lada', 'SEAT', 'Alfa Romeo'], ['Volkswagen', 'SEAT', 'Škoda', 'Audi'], ['Ford', 'Lincoln', 'Mazda'], ['Renault', 'Dacia', 'Nissan'], ['Peugeot', 'Citroën', 'Fiat', 'Opel'], ['Hyundai', 'Kia', 'Dodge']];
const sisters = (a, b) => SISTERS.some((group) => group.includes(a) && group.includes(b));

const build = {
  movies(t) { films(t, load('film')); },
  marvel(t) {
    films(t, load('mcuFilm', 'marvelFilm'), { cast: 5, reverse: 5, order: 40 });
    heroes(t, marvelHeroes, 'Marvel');
    sides(t, marvelHeroes, dcHeroes, 'Marvel', 'DC', 90);
  },
  dc(t) {
    films(t, load('dcFilm'), { cast: 5, reverse: 5, order: 30 });
    heroes(t, dcHeroes, 'DC');
    sides(t, dcHeroes, marvelHeroes, 'DC', 'Marvel', 90);
  },
  tv(t) {
    const shows = load('tv');
    // Long casts of guest stars are never complete, so these can't be safe wrong answers.
    const scripted = shows.filter((s) => !/^(ER|24|Lost)$|CSI|NCIS|law & order|poirot|midsomer|doctor who|saturday night|top gear|murder, she|love boat|columbo|grey's anatomy|house$|street|eastenders|casualty|tatort|derrick|simpsons|criminal minds|bones|castle|x-files|twilight zone|hitchcock/i.test(s.name));
    const isPerson = (v) => !/\b(BBC|MTV|ITV|NBC|HBO|network|studios?|entertainment|television|productions?|company|channel)\b/i.test(v.name);
    const era = ['P580'];
    t.about(shows, { kind: 'creator', props: ['P170'], partners: true, keep: isPerson, era, harder: 0.2, ask: (s) => `Who created the TV series ${s.name}?`, why: (s) => `${s.name} was created by ${and(s.values('P170').map((v) => v.name))}.` });
    t.about(scripted, { kind: 'cast', props: ['P161'], minUses: 2, era, per: 2, ask: (s) => `Which of these people appears in the TV series ${s.name}?`, why: (s, v) => `${v.name} is in the cast of ${s.name}.` });
    t.from(scripted, { kind: 'appeared', props: ['P161'], era, per: 2, keep: (v) => v.fame >= 35, ask: (v) => `Which of these TV series features ${v.name}?`, why: (s, v) => `${v.name} is in the cast of ${s.name}.` });
    t.about(shows, { kind: 'network', props: ['P449'], minUses: 2, era, only: true, harder: 0.1, ask: (s) => `Where was the TV series ${s.name} first shown?`, why: (s, v) => `${s.name} was first shown on ${v.name}.` });
    t.year(shows, { kind: 'year', props: ['P580'], ask: (s) => `In which year did the TV series ${s.name} begin?`, why: (s, y) => `${s.name} began in ${y}.` });
    t.first(shows, { kind: 'first', props: ['P580'], gap: 3, spread: 30, count: 150, ask: 'Which of these TV series began first?', why: timeline });
  },
  anime(t) {
    // Records mix animation studios with the companies that paid for or sold the work.
    const isStudio = (v) => !/aniplex|\bTV\b|television|shogakukan|kadokawa|toho|warner|comics|capcom|bandai(?! namco pictures)|dentsu|shueisha|kodansha|canyon|licensing|broadcast|entertainment corporation|square|avex|sony|movic|genco|lantis|netflix|crunchyroll|king records|victor|nhk|tokyo|asahi|hakuhodo|funimation|viz|disney|pictures japan|mbs/i.test(v.name);
    const series = load('animeSeries');
    const movies = load('animeFilm');
    const manga = load('manga');
    appearsIn(t, load('animeCharacter'), [...series, ...movies, ...manga], 'anime or manga', 10);
    t.about([...series], { kind: 'studio', props: ['P272'], keep: isStudio, era: ['P580'], harder: 0.15, ask: (s) => `Which studio made the anime ${s.name}?`, why: (s) => `${s.name} was made by ${and(s.values('P272').map((v) => v.name))}.` });
    t.from([...series], { kind: 'studio-of', props: ['P272'], keep: isStudio, era: ['P580'], per: 6, harder: 0.15, ask: (v) => `Which of these anime series was made by ${v.name}?`, why: (s, v) => `${v.name} made ${s.name}.` });
    t.about(movies, { kind: 'director', props: ['P57'], era: ['P577'], ask: (s) => `Who directed the anime film ${s.name}?`, why: (s) => `${s.name} was directed by ${and(s.values('P57').map((v) => v.name))}.` });
    t.from(movies, { kind: 'directed', props: ['P57'], era: ['P577'], per: 5, ask: (v) => `Which of these anime films did ${v.name} direct?`, why: (s, v) => `${v.name} directed ${s.name}.` });
    t.about(movies, { kind: 'film-studio', props: ['P272'], keep: isStudio, era: ['P577'], harder: 0.1, ask: (s) => `Which studio made the anime film ${s.name}?`, why: (s) => `${s.name} was made by ${and(s.values('P272').map((v) => v.name))}.` });
    t.about(manga, { kind: 'author', props: ['P50'], era: ['P580'], ask: (s) => `Who created the manga ${s.name}?`, why: (s) => `${s.name} was created by ${and(s.values('P50').map((v) => v.name))}.` });
    t.from(manga, { kind: 'wrote', props: ['P50'], era: ['P580'], per: 4, harder: 0.1, ask: (v) => `Which of these manga is by ${v.name}?`, why: (s, v) => `${s.name} was created by ${and(s.values('P50').map((x) => x.name))}.` });
    t.year(series, { kind: 'year', props: ['P580'], harder: 0.25, ask: (s) => `In which year did the anime ${s.name} begin?`, why: (s, y) => `${s.name} began in ${y}.` });
    t.first(series, { kind: 'first', props: ['P580'], gap: 3, spread: 25, count: 90, ask: 'Which of these anime series began first?', why: timeline });
  },
  cartoons(t) {
    const shows = load('animatedSeries');
    films(t, load('animatedFilm'), { cast: 0, reverse: 4, order: 90 });
    t.about(load('animatedFilm'), { kind: 'voice', props: ['P725'], minUses: 2, era: ['P577'], per: 2, ask: (s) => `Who is one of the voices in ${s.name}?`, why: (s, v) => `${v.name} is in the voice cast of ${s.name}.` });
    appearsIn(t, load('animatedCharacter'), [...shows, ...load('animatedFilm')], 'film or series', 15);
    t.about(shows, { kind: 'creator', props: ['P170'], partners: true, era: ['P580'], harder: 0.15, ask: (s) => `Who created the animated series ${s.name}?`, why: (s) => `${s.name} was created by ${and(s.values('P170').map((v) => v.name))}.` });
    t.about(shows, { kind: 'network', props: ['P449'], minUses: 2, era: ['P580'], only: true, ask: (s) => `Which channel first showed ${s.name}?`, why: (s, v) => `${s.name} was first shown on ${v.name}.` });
    t.year(shows, { kind: 'series-year', props: ['P580'], ask: (s) => `In which year did the animated series ${s.name} begin?`, why: (s, y) => `${s.name} began in ${y}.` });
    t.first(shows, { kind: 'series-first', props: ['P580'], gap: 3, spread: 30, count: 80, ask: 'Which of these animated series began first?', why: timeline });
  },
  games(t) {
    const games = load('game');
    const era = ['P577'];
    t.about(games, { kind: 'developer', props: ['P178'], minUses: 2, era, ask: (s) => `Which company developed the video game ${s.name}?`, why: (s) => `${s.name} was developed by ${and(s.values('P178').map((v) => v.name))}.` });
    t.from(games, { kind: 'developed', props: ['P178'], era, per: 6, ask: (v) => `Which of these games was developed by ${v.name}?`, why: (s, v) => `${v.name} developed ${s.name}.` });
    t.about(games, { kind: 'series', props: ['P179'], era, only: true, ask: (s) => `Which series does the game ${s.name} belong to?`, why: (s, v) => `${s.name} is part of the ${v.name} series.` });
    t.year(games, { kind: 'year', props: ['P577'], ask: (s) => `In which year was the video game ${s.name} first released?`, why: (s, y) => `${s.name} was released in ${y}.` });
    t.first(games, { kind: 'first', props: ['P577'], gap: 3, spread: 25, count: 250, ask: 'Which of these video games came out first?', why: timeline });
    appearsIn(t, load('gameCharacter'), games, 'game', 20);
  },
  books(t) {
    // Undated and very old works are mostly scripture and scholarship: poor material for a party quiz.
    const books = load('book').filter((b) => b.era('P577') >= 1300 && !/covenant|charter|declaration|convention|bible|gospel|qur|torah|constitution/i.test(b.name));
    const era = ['P577'];
    t.about(books, { kind: 'author', props: ['P50'], era, ask: (s) => `Who wrote ${s.name}?`, why: (s) => `${s.name} was written by ${and(s.values('P50').map((v) => v.name))}.` });
    t.from(books, { kind: 'wrote', props: ['P50'], era, per: 4, ask: (v) => `Which of these did ${v.name} write?`, why: (s, v) => `${v.name} wrote ${s.name}.` });
    t.first(books, { kind: 'first', props: ['P577'], gap: 12, spread: 160, count: 200, harder: 0.1, ask: 'Which of these was published first?', why: timeline });
    appearsIn(t, load('bookCharacter'), books, 'book', 25);
  },
  music(t) {
    const songs = load('song').filter((x) => !x.values('P175').some((v) => /Stallman/.test(v.name)));
    const albums = load('album');
    const bands = tidyCountries(load('band'));
    // A song recorded by several artists has no single right answer, hence `only`.
    for (const [list, noun] of [[songs, 'song'], [albums, 'album']]) {
      t.about(list, { kind: `${noun}-artist`, props: ['P175'], only: true, era: ['P577'], ask: (s) => `Who released the ${noun} "${s.name}"?`, why: (s) => `"${s.name}" is by ${and(s.values('P175').map((v) => v.name))}.` });
      t.from(list, { kind: `${noun}-by`, props: ['P175'], only: true, era: ['P577'], per: 4, ask: (v) => `Which of these ${noun}s is by ${v.name}?`, why: (s, v) => `"${s.name}" is by ${and(s.values('P175').map((x) => x.name))}.` });
      // Singles are often dated by album, single or video, so only albums get year questions.
      if (noun === 'album') t.year(list, { kind: `${noun}-year`, props: ['P577'], ask: (s) => `In which year was the ${noun} "${s.name}" released?`, why: (s, y) => `"${s.name}" was released in ${y}.` });
    }
    t.about(bands, { kind: 'member', props: ['P527'], ask: (s) => `Who has been a member of the band ${s.name}?`, why: (s, v) => `${v.name} has been a member of ${s.name}.` });
    t.about(bands, { kind: 'band-country', props: ['P495'], only: true, keep: isCountry, ask: (s) => `Which country is the band ${s.name} from?`, why: (s, v) => `${s.name} are from ${the(v.name)}.` });
    t.first(bands, { kind: 'band-first', props: ['P571'], gap: 5, spread: 45, count: 100, ask: 'Which of these bands formed first?', why: timeline });
  },

  football(t) {
    const players = athletes('footballer', { allow: /football/i });
    const clubs = tidyCountries(load('footballClub'));
    countryOfPlayer(t, players, 'football', 'footballer');
    t.about(players.filter(tidyCareer), { kind: 'club', props: ['P54'], minUses: 2, era: ['P569'], keep: isClub, sure: dated, per: 2, ask: (s) => `Which of these clubs has ${s.name} played for?`, why: (s, v) => `${s.name} has played for ${v.name}.` });
    t.from(players.filter(tidyCareer), { kind: 'played-for', props: ['P54'], era: ['P569'], keep: (v) => isClub(v) && v.fame >= 60, sure: dated, per: 12, ask: (v) => `Which of these footballers has played for ${v.name}?`, why: (s, v) => `${s.name} has played for ${v.name}.` });
    t.about(clubs, { kind: 'club-country', props: ['P17'], only: true, keep: isCountry, ask: (s) => `In which country is the football club ${s.name} based?`, why: (s, v) => `${s.name} is based in ${the(v.name)}.` });
    t.first(clubs, { kind: 'club-first', props: ['P571'], gap: 6, spread: 70, count: 90, harder: 0.3, ask: 'Which of these football clubs was founded first?', why: timeline });
    worldCups(t);
  },
  cricket(t) { countryOfPlayer(t, athletes('cricketer'), 'cricket', 'cricketer'); },
  basketball(t) {
    const team = (name) => (/^[A-Z].* (\w+s|Jazz|Heat|Magic|Thunder)$/.test(name) ? `the ${name}` : name);
    const players = athletes('basketballer').filter((p) => p.facts.dated);
    countryOfPlayer(t, players, 'basketball', 'basketball player');
    t.about(players.filter(tidyCareer), { kind: 'team', props: ['P54'], minUses: 2, era: ['P569'], keep: isClub, sure: dated, per: 2, ask: (s) => `Which of these teams has ${s.name} played for?`, why: (s, v) => `${s.name} has played for ${team(v.name)}.` });
    t.from(players.filter(tidyCareer), { kind: 'played-for', props: ['P54'], era: ['P569'], keep: (v) => isClub(v) && v.fame >= 40, sure: dated, per: 10, ask: (v) => `Which of these basketball players has played for ${team(v.name)}?`, why: (s, v) => `${s.name} has played for ${team(v.name)}.` });
  },
  tennis(t) { countryOfPlayer(t, athletes('tennisPlayer'), 'tennis', 'tennis player'); },
  f1(t) {
    const drivers = athletes('racer');
    countryOfPlayer(t, drivers, 'Formula One', 'racing driver');
    t.about(drivers, { kind: 'team', props: ['P54'], minUses: 2, era: ['P569'], keep: (v) => v.fame >= 12, ask: (s) => `Which of these teams has ${s.name} raced for?`, why: (s, v) => `${s.name} has raced for ${v.name}.` });
  },
  olympics(t) {
    const games = tidyCountries(load('olympics', 'winterOlympics')).filter((g) => /^\d{4} (Summer|Winter) Olympics$/.test(g.name) && ![1916, 1940, 1944].includes(Number(g.name.slice(0, 4))) && Number(g.name.slice(0, 4)) <= 2026);
    t.about(games, { kind: 'country', props: ['P17'], only: true, keep: isCountry, ask: (s) => `Which country hosted the ${s.name}?`, why: (s, v) => `${the(v.name).replace(/^t/, 'T')} hosted the ${s.name}.` });
    t.about(games, { kind: 'city', props: ['P276'], only: true, ask: (s) => `Which city hosted the ${s.name}?`, why: (s, v) => `${v.name} hosted the ${s.name}.` });
    t.from(games, { kind: 'hosted', props: ['P17'], per: 4, keep: isCountry, harder: 0.1, ask: (v) => `Which of these Games did ${the(v.name)} host?`, why: (s, v) => `${the(v.name).replace(/^t/, 'T')} hosted the ${s.name}.` });
  },

  geography(t) {
    const places = world.filter((c) => !DISPUTED.test(c.name));
    const settled = (v) => !DISPUTED.test(v.name);
    t.about(places.filter((p) => !CAPITAL_UNCLEAR.test(p.name)), { kind: 'capital', props: ['P36'], only: true, keep: settled, ask: (s) => `What is the capital of ${the(s.name)}?`, why: (s, v) => `${v.name} is the capital of ${the(s.name)}.` });
    t.from(places.filter((p) => !CAPITAL_UNCLEAR.test(p.name)), { kind: 'capital-of', props: ['P36'], per: 1, keep: settled, ask: (v) => `${v.name} is the capital of which country?`, why: (s, v) => `${v.name} is the capital of ${the(s.name)}.` });
    t.about(places, { kind: 'currency', props: ['P38'], only: true, keep: (v) => !/bitcoin/i.test(v.name), harder: 0.2, ask: (s) => `Which currency is used in ${the(s.name)}?`, why: (s, v) => `${the(s.name).replace(/^t/, 'T')} uses the ${v.name}.` });
    t.about(places, { kind: 'peak', props: ['P610'], only: true, harder: 0.35, ask: (s) => `What is the highest point in ${the(s.name)}?`, why: (s, v) => `${v.name} is the highest point in ${the(s.name)}.` });
    borders(t, places);
    const cities = tidyCountries(load('city')).filter((c) => !DISPUTED.test(c.name));
    for (const c of cities) t.zones.set(c.name, ZONES.get(c.values('P17')[0]?.name));
    t.about(cities, { kind: 'city', props: ['P17'], only: true, keep: isCountry, ask: (s) => `In which country is the city of ${s.name}?`, why: (s, v) => `${s.name} is in ${the(v.name)}.` });
    t.from(cities, { kind: 'city-in', props: ['P17'], per: 6, keep: isCountry, ask: (v) => `Which of these cities is in ${the(v.name)}?`, why: (s, v) => `${s.name} is in ${the(v.name)}.` });
    const sights = tidyCountries(load('attraction', 'mountain')).filter((c) => !DISPUTED.test(c.name) && s1(c) && !/stadium|stadion|est[aá]dio|arena|\bpark$/i.test(c.name));
    t.about(sights, { kind: 'sight', props: ['P17'], only: true, keep: isCountry, ask: (s) => `In which country would you find ${s.name}?`, why: (s, v) => `${s.name} is in ${the(v.name)}.` });
    const rivers = tidyCountries(load('river'));
    t.from(rivers, { kind: 'river', props: ['P17'], per: 5, harder: 0.15, keep: isCountry, ask: (v) => `Which of these rivers flows through ${the(v.name)}?`, why: (s, v) => `The ${s.name} flows through ${the(v.name)}.` });
  },
  history(t) {
    const battles = load('battle').filter((b) => !/attack|bomb|invasion of (Ukraine|Gaza)|intifada/i.test(b.name));
    t.year(battles, { kind: 'year', props: ['P585'], harder: 0.2, ask: (s) => `In which year did the ${s.name.replace(/^the /i, '')} take place?`, why: (s, y) => `The ${s.name.replace(/^the /i, '')} took place in ${y}.` });
    t.first(battles, { kind: 'first', props: ['P585'], gap: 25, spread: 400, count: 110, ask: 'Which of these battles came first?', why: timeline });
    t.about(battles, { kind: 'war', props: ['P361'], only: true, keep: (v) => v.fame >= 30 && !/campaign|empire|taliban|afghanistan|iraq|gaza|ukraine|^battle|operation|20\d\d/i.test(v.name), ask: (s) => `The ${s.name.replace(/^the /i, '')} was part of which conflict?`, why: (s, v) => `The ${s.name.replace(/^the /i, '')} was part of the ${v.name.replace(/^the /i, '')}.` });
    const people = load('historicFigure').filter((p) => !/jesus|muhammad|moses|abraham|buddha|^mary$|saint|\bpaul\b/i.test(p.name));
    t.first(people, { kind: 'born', props: ['P569'], gap: 40, spread: 450, count: 420, ask: 'Which of these people was born first?', why: timeline });
    t.about(people, { kind: 'birthplace', props: ['P19'], only: true, keep: (v) => v.fame >= 45 && !/house|hospital|castle|château|\bfort\b|palace|district|township|county|india$/i.test(v.name), era: ['P569'], harder: 0.25, ask: (s) => `Where was ${s.name} born?`, why: (s, v) => `${s.name} was born in ${v.name}.` });
  },
  science(t) {
    const elements = load('element').filter((e) => /^[A-Z][a-z]?$/.test(e.facts.P246?.[0] ?? ''));
    const number = (e) => Number(e.facts.P1086?.[0]);
    const nearby = (e, by) => elements.filter((x) => x !== e).sort((a, b) => by(a, e) - by(b, e)).slice(0, 8);
    for (const e of elements) {
      const symbol = e.facts.P246[0];
      const alike = nearby(e, (a) => (a.name[0] === e.name[0] ? 0 : 1) + t.random());
      const beside = nearby(e, (a) => Math.abs(number(a) - number(e)) + t.random() * 6);
      t.add('symbol', e.fame, `What is the chemical symbol for ${e.name}?`, symbol, alike.slice(0, 3).map((x) => x.facts.P246[0]), `${e.name} has the symbol ${symbol}.`);
      t.add('element', e.fame, `Which element has the symbol ${symbol}?`, e.name, alike.slice(3, 6).map((x) => x.name), `${symbol} stands for ${e.name}.`);
      t.add('number', e.fame, `Which element has atomic number ${number(e)}?`, e.name, beside.slice(0, 3).map((x) => x.name), `${e.name} has atomic number ${number(e)}.`, 0.3);
    }
    // Wikidata writes everyday nouns in lower case ("chlorine") and names of asteroids, parties and holidays in capitals.
    const found = load('discovery').filter((d) => /^[a-z]/.test(d.name) && !/ism$|\bday\b|syndrome|disease|theorem|^(sum|gravity|radar|photography|television|telephone|telescope|car|loudspeaker|helium|open society|acceleration|algebra|geometry|cinema|film|bicycle|battery|calculus|light bulb|incandescent light bulb|airplane|steam engine|internal combustion engine|internet|radio|microscope|dna)$/.test(d.name)); // Things with rival inventors.
    const isPerson = (v) => /^[A-Z].* [A-Z]/.test(v.name) && !/\d|project|university|institute|laborator|company|corporation|survey|telescope|team|collaboration|society|inc\.|centre|center/i.test(v.name);
    t.about(found, { kind: 'discoverer', props: ['P61'], keep: isPerson, era: ['P575'], harder: 0.1, ask: (s) => `Who is credited with this discovery or invention: ${s.name}?`, why: (s) => `${s.name}: credited to ${and(s.values('P61').map((v) => v.name))}.` });
    t.from(found, { kind: 'discovered', props: ['P61'], era: ['P575'], per: 2, keep: (v) => isPerson(v) && v.fame >= 50, harder: 0.1, ask: (v) => `Which of these is ${v.name} credited with discovering or inventing?`, why: (s, v) => `${v.name} is credited with this: ${s.name}.` });
    const moons = load('moon').filter((m) => ['Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'].includes(m.values('P397')[0]?.name));
    const planets = ['Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto', 'Earth'].map((name) => ({ name, fame: 200, era: null }));
    t.about(moons, { kind: 'moon', props: ['P397'], only: true, pool: planets, ask: (s) => `${s.name} is a moon of which planet or dwarf planet?`, why: (s, v) => `${s.name} orbits ${v.name}.` });
    t.from(moons, { kind: 'moon-of', props: ['P397'], per: 5, ask: (v) => `Which of these is a moon of ${v.name}?`, why: (s, v) => `${s.name} orbits ${v.name}.` });
  },
  mythology(t) {
    const TRADITIONS = [[/greek|olympian|titan|oceanid|nereid|muse/i, 'Greek'], [/roman/i, 'Roman'], [/norse|germanic|æsir|vanir/i, 'Norse'], [/egypt/i, 'Egyptian'], [/hindu/i, 'Hindu'], [/mesopotamia|sumerian/i, 'Mesopotamian'], [/aztec/i, 'Aztec'], [/japanese|kami|shinto/i, 'Japanese'], [/celtic|irish/i, 'Celtic']];
    const gods = load('deity').map((d) => {
      const kinds = d.values('P31').map((v) => v.name).join(' ');
      return { d, from: TRADITIONS.filter(([pattern]) => pattern.test(kinds)).map(([, name]) => name) };
    }).filter((g) => g.from.length === 1);
    for (const { d, from: [tradition] } of gods) {
      const others = TRADITIONS.map(([, name]) => name).filter((name) => name !== tradition && !(tradition === 'Greek' && name === 'Roman') && !(tradition === 'Roman' && name === 'Greek'));
      const wrong = others.map((o) => [t.random(), o]).sort((a, b) => a[0] - b[0]).slice(0, 3).map(([, o]) => o);
      t.add('tradition', d.fame, `${d.name} is a figure from which tradition?`, tradition, wrong, `${d.name} belongs to ${tradition} tradition.`);
      const strangers = gods.filter((g) => g.from[0] !== tradition).map((g) => g.d);
      t.add('figure', d.fame, `Which of these is a figure from ${tradition} tradition?`, d.name, t.pickWrong(strangers, d, [d])?.map((w) => w.name), `${d.name} belongs to ${tradition} tradition.`);
    }
    t.about(gods.map((g) => g.d), { kind: 'father', props: ['P22'], only: true, harder: 0.2, ask: (s) => `Who is usually named as the father of ${s.name}?`, why: (s, v) => `${v.name} is usually named as the father of ${s.name}.` });
    t.about(gods.map((g) => g.d).filter((d) => d.name !== 'Balarama'), { kind: 'mother', props: ['P25'], only: true, harder: 0.25, ask: (s) => `Who is usually named as the mother of ${s.name}?`, why: (s, v) => `${v.name} is usually named as the mother of ${s.name}.` });
  },
  art(t) {
    // Dozens of painters made a "Saint Sebastian" or a "Self-Portrait".
    const GENERIC = /^(the )?(saint|st\.?|madonna|virgin|holy|annunciation|crucifixion|piet|adoration|judith|venus|nativity|self[- ]portrait|portrait of an? |last supper|baptism|resurrection|assumption|coronation|deposition|descent|entombment|lamentation|flagellation|ecce|christ|david|susanna|salome|lucretia|leda|danae|danaë|bacchus|diana|still life|mary magdalene|penitent|salvator|sacred|bathsheba|narcissus|nude|bather|sunflowers|water lilies|kiss$|scream$|three graces|flora$|vanitas|landscape|allegory)/i;
    const works = load('painting', 'sculpture').filter((w) => !GENERIC.test(w.name));
    for (const w of works) for (const [id, entry] of Object.entries(w.names)) if (/^Department of .* of the Louvre$|^Louvre Museum$/.test(entry[0])) w.names[id] = ['Louvre', entry[1]];
    t.about(works, { kind: 'artist', props: ['P170'], era: ['P571'], ask: (s) => `Who created the artwork ${s.name}?`, why: (s, v) => `${s.name} is by ${v.name}.`, only: true });
    t.from(works, { kind: 'made', props: ['P170'], era: ['P571'], per: 5, ask: (v) => `Which of these artworks is by ${v.name}?`, why: (s, v) => `${s.name} is by ${v.name}.` });
    t.about(works, { kind: 'museum', props: ['P195'], only: true, minUses: 2, harder: 0.3, ask: (s) => `Which collection does ${s.name} belong to?`, why: (s, v) => `${s.name} belongs to ${v.name}.` });
  },
  food(t) {
    const dishes = tidyCountries(load('dish', 'dishClass')).filter((d) => d.values('P495').length === 1 && !UNSETTLED_FOOD.has(d.name.toLowerCase()));
    t.about(dishes, { kind: 'origin', props: ['P495'], only: true, keep: isCountry, ask: (s) => `Which country does this food or drink come from: ${s.name}?`, why: (s, v) => `${s.name} comes from ${the(v.name)}.` });
    t.from(dishes, { kind: 'from', props: ['P495'], per: 14, keep: isCountry, ask: (v) => `Which of these foods or drinks comes from ${the(v.name)}?`, why: (s, v) => `${s.name} comes from ${the(v.name)}.` });
  },
  technology(t) {
    const companies = tidyCountries(load('company')).filter((c) => !/\bFC\b|Ajax|Wolfsburg|Metro$|Major League|Development Bank|India Company|Universal Music|Alexa|Commercial Aircraft|TotalEnergies|WWE|Mercedes-Benz$/.test(c.name));
    const isPerson = (v) => !/IBM|Microsoft|Sun Micro|Research/.test(v.name);
    const software = load('software').filter((x) => !/^(Java|Uber|DuckDuckGo|TikTok|MATLAB|Wikipedia:.*)$/.test(x.name));
    const languages = load('language').filter((l) => !/simulink|g-code|visicalc|user interface|markup|intermediate|webgl|opencl|^make$|mathcad|backus|assembl|octave|scilab|^sass$|cascading|xpath|xslt|mathematica|maple|^tex$|c shell|bourne|jscript|foxpro|plankalk|^ALGOL$|matlab/i.test(l.name));
    t.about(companies, { kind: 'founder', props: ['P112'], partners: true, keep: (v) => !/Leyland|Motor|Company|Group|Corporation|Inc\.|\bAG\b/.test(v.name), era: ['P571'], ask: (s) => `Who was a founder of ${s.name}?`, why: (s) => `${s.name} was founded by ${and(s.values('P112').map((v) => v.name))}.` });
    t.about(companies, { kind: 'company-country', props: ['P17'], only: true, keep: isCountry, ask: (s) => `Which country is the company ${s.name} based in?`, why: (s, v) => `${s.name} is based in ${the(v.name)}.` });
    t.first(companies, { kind: 'company-first', props: ['P571'], gap: 8, spread: 90, count: 150, ask: 'Which of these companies was founded first?', why: timeline });
    t.about(software, { kind: 'maker', props: ['P178'], era: ['P571'], ask: (s) => `Who developed ${s.name}?`, why: (s, v) => `${s.name} was developed by ${v.name}.` });
    t.about(languages, { kind: 'designer', props: ['P287'], partners: true, keep: isPerson, era: ['P571'], ask: (s) => `Who designed the programming language ${s.name}?`, why: (s) => `${s.name} was designed by ${and(s.values('P287').map((v) => v.name))}.` });
    t.first(languages, { kind: 'language-first', props: ['P571'], gap: 5, spread: 45, count: 60, ask: 'Which of these programming languages appeared first?', why: timeline });
  },
  vehicles(t) {
    // The badge on the car is what people know: "Citroën", not whichever group owns it today. So read it from the name.
    const cars = load('carModel').flatMap((c) => {
      const brand = BRANDS.find((b) => plain(c.name).startsWith(`${plain(b)} `));
      const model = brand && c.name.slice(brand.length).trim();
      return model && /[a-z]{3}/i.test(model) && !/^(gt|rs|series|class|type)\b/i.test(model) ? [{ name: model, brand, fame: c.fame, era: c.era('P571') }] : [];
    });
    const shared = new Set(cars.map((c) => plain(c.name)).filter((name, i, all) => all.indexOf(name) !== i));
    const sizes = new Map(BRANDS.map((b) => [b, cars.filter((c) => c.brand === b).length]));
    for (const c of cars.filter((x) => !shared.has(plain(x.name)))) {
      const brands = BRANDS.filter((b) => b !== c.brand && !sisters(b, c.brand) && sizes.get(b) >= 3).map((name) => ({ name, fame: 60, era: null }));
      const truth = { name: c.brand, fame: 60, era: null };
      t.add('maker', c.fame, `Which car brand is behind the ${c.name}?`, c.brand, t.pickWrong(brands, truth, [truth])?.map((w) => w.name), `The full name is ${c.brand} ${c.name}.`);
    }
    for (const brand of BRANDS) {
      const own = cars.filter((c) => c.brand === brand && !shared.has(plain(c.name)));
      for (const c of [...own].sort((a, b) => b.fame - a.fame).slice(0, 10)) {
        t.add('made', c.fame, `Which of these cars is a ${brand}?`.replace(/ a ([AEIO])/, ' an $1'), c.name, t.pickWrong(cars.filter((x) => x.brand !== brand && !sisters(x.brand, brand)), c, own)?.map((w) => w.name), `The full name is ${brand} ${c.name}.`);
      }
    }
  },
};

/** Ranges and peaks that lie in one country are fine; whole continents of attractions are not. */
function s1(place) { return place.values('P17').length === 1; }

/** Wikidata counts borders at sea. A quiz player means a border you can walk across. */
const ISLANDS = /nauru|marshall|micronesia|kiribati|tuvalu|tonga|fiji|samoa|solomon|vanuatu|palau|new zealand|australia|japan|philippines|sri lanka|maldives|madagascar|mauritius|seychelles|comoros|cape verde|são tomé|malta|cyprus|iceland|cuba|jamaica|bahamas|barbados|trinidad|grenada|^saint |^dominica$|antigua|singapore|bahrain/i;
// Also borders that are disputed or no longer exist.
const SEA_ONLY = ['Italy/Algeria', 'United Kingdom/Argentina', 'France/Venezuela', 'United States/Venezuela', 'United States/Dominican Republic', 'United States/Haiti', 'United States/Panama', 'Albania/Serbia', 'Sudan/Kenya', 'Sudan/Democratic Republic of the Congo', 'India/Afghanistan', 'China/Pakistan', 'Russia/United States', 'Denmark/Sweden', 'Denmark/Norway', 'Canada/Denmark', 'France/United Kingdom', 'Greece/Italy', 'Albania/Italy', 'Italy/Tunisia', 'Algeria/Spain', 'Croatia/Italy', 'Finland/Estonia', 'Estonia/Finland', 'Brazil/France', 'France/Suriname', 'France/Netherlands', 'Iran/United Arab Emirates', 'Iran/Saudi Arabia', 'Iran/Kuwait', 'Iran/Qatar', 'Iran/Oman', 'India/Indonesia', 'Indonesia/Thailand', 'Indonesia/Vietnam', 'Indonesia/India', 'Belgium/United Kingdom', 'Netherlands/United Kingdom', 'Norway/United Kingdom', 'Germany/United Kingdom', 'Germany/Sweden', 'Poland/Sweden', 'Latvia/Sweden', 'Lithuania/Sweden', 'Estonia/Sweden', 'China/South Korea', 'Morocco/Spain', 'Qatar/United Arab Emirates', 'Spain/United Kingdom', 'Libya/Greece', 'Egypt/Greece', 'Egypt/Jordan', 'Egypt/Saudi Arabia', 'Haiti/Colombia', 'Colombia/Haiti', 'Colombia/Costa Rica', 'Colombia/Honduras', 'Colombia/Nicaragua', 'Colombia/Dominican Republic', 'Dominican Republic/Venezuela', 'Netherlands/Venezuela', 'Djibouti/Yemen', 'Eritrea/Saudi Arabia', 'Eritrea/Yemen', 'Saudi Arabia/Sudan', 'Romania/Turkey', 'Russia/Turkey', 'Turkey/Ukraine', 'Gabon/São Tomé and Príncipe', 'Equatorial Guinea/Nigeria'];
const seaOnly = (a, b) => ISLANDS.test(a) || ISLANDS.test(b) || SEA_ONLY.includes(`${a}/${b}`) || SEA_ONLY.includes(`${b}/${a}`);

function borders(t, places) {
  const byId = new Map(places.map((p) => [p.id, p]));
  for (const place of places) {
    const next = (place.facts.P47 ?? []).map((id) => byId.get(id)).filter(Boolean);
    const walkable = next.filter((p) => !seaOnly(p.name, place.name));
    const continent = new Set(place.facts.P30 ?? []);
    if (!walkable.length || !place.complete('P47')) continue;
    const far = places.filter((p) => p !== place && !next.includes(p) && !(p.facts.P47 ?? []).includes(place.id) && (p.facts.P30 ?? []).some((c) => continent.has(c)));
    for (const right of walkable.sort((a, b) => b.fame - a.fame).slice(0, 2)) {
      t.add('border', Math.min(place.fame, right.fame), `Which of these countries shares a border with ${the(place.name)}?`, right.name, t.pickWrong(far, right, [right])?.map((w) => w.name), `${right.name} borders ${the(place.name)}.`, 0.05);
    }
  }
}

function worldCups(t) {
  const cups = tidyCountries(load('worldCupSeason')).filter((c) => /^\d{4} FIFA World Cup$/.test(c.name) && Number(c.name.slice(0, 4)) <= 2022);
  const england = cups.find((c) => c.name.startsWith('1966'));
  if (england) england.names[england.facts.P17[0]] = ['England', 300];
  for (const c of cups) for (const [id, entry] of Object.entries(c.names)) c.names[id] = [entry[0].replace(/ (men's )?national (association )?football team$/, ''), entry[1]];
  t.about(cups, { kind: 'cup-host', props: ['P17'], only: true, keep: isCountry, ask: (s) => `Which country hosted the ${s.name}?`, why: (s, v) => `${the(v.name).replace(/^t/, 'T')} hosted the ${s.name}.` });
  t.about(cups, { kind: 'cup-winner', props: ['P1346'], only: true, ask: (s) => `Which team won the ${s.name}?`, why: (s, v) => `${v.name} won the ${s.name}.` });
}

export const recipeIds = Object.keys(build);
export function generate(id) {
  const topic = new Topic(id);
  topic.zones = new Map(ZONES);
  build[id]?.(topic);
  return topic;
}
