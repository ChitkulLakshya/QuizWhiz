// What to collect from Wikidata (CC0). `min` is the number of Wikipedia
// languages covering a subject: a good measure of how well known it is.
// `where` selects ?x. `props` lists the facts to keep about each subject.
const is = (...ids) => `VALUES ?t { ${ids.map((i) => `wd:${i}`).join(' ')} } ?x wdt:P31 ?t.`;
const job = (id) => `?x wdt:P106 wd:${id}.`;
const universe = (...ids) => `VALUES ?u { ${ids.map((i) => `wd:${i}`).join(' ')} } ?x wdt:P1080 ?u.`;

const PLAYER = ['P27', 'P1532', 'P569', 'P106'];

export const SUBJECTS = {
  // Entertainment
  film: { min: 32, where: is('Q11424'), props: ['P57', 'P577', 'P161', 'P86', 'P166'] },
  animatedFilm: { min: 25, where: is('Q202866', 'Q29168811'), props: ['P57', 'P577', 'P272', 'P725', 'P86'] },
  mcuFilm: { min: 15, where: '?x wdt:P179 wd:Q642878; wdt:P31 wd:Q11424.', props: ['P57', 'P577', 'P161', 'P86'] },
  dcFilm: { min: 20, where: '?c wdt:P1080 wd:Q1152150. ?x wdt:P674 ?c; wdt:P31 wd:Q11424.', props: ['P57', 'P577', 'P161', 'P86'] },
  marvelFilm: { min: 20, where: '?c wdt:P1080 wd:Q2246088. ?x wdt:P674 ?c; wdt:P31 wd:Q11424.', props: ['P57', 'P577', 'P161', 'P86'] },
  marvelCharacter: { min: 8, where: universe('Q2246088', 'Q642878', 'Q931597'), props: ['P170', 'P175', 'P463', 'P22', 'P25', 'P1441', 'P4584', 'P31', 'P1080'] },
  dcCharacter: { min: 8, where: universe('Q1152150'), props: ['P170', 'P175', 'P463', 'P22', 'P25', 'P1441', 'P4584', 'P31', 'P1080'] },
  tv: { min: 25, where: is('Q5398426'), props: ['P170', 'P449', 'P580', 'P161', 'P495'] },
  animeSeries: { min: 12, where: is('Q63952888', 'Q113671041'), props: ['P272', 'P57', 'P580', 'P449'] },
  animeFilm: { min: 12, where: is('Q20650540'), props: ['P272', 'P57', 'P577'] },
  manga: { min: 12, where: is('Q21198342', 'Q21202185'), props: ['P50', 'P123', 'P580', 'P1433'] },
  animeCharacter: { min: 6, where: is('Q87576284', 'Q80447738'), props: ['P1441', 'P170', 'P1080'] },
  animatedSeries: { min: 15, where: is('Q581714', 'Q117467246'), props: ['P170', 'P449', 'P580', 'P272'] },
  animatedCharacter: { min: 10, where: is('Q15711870'), props: ['P1441', 'P170', 'P725'] },
  game: { min: 18, where: is('Q7889'), props: ['P178', 'P123', 'P577', 'P179'] },
  gameCharacter: { min: 6, where: is('Q1569167'), props: ['P1441', 'P179', 'P170', 'P8345'] },
  book: { min: 25, where: is('Q7725634', 'Q8261', 'Q47461344', 'Q149537', 'Q1667921'), props: ['P50', 'P577'] },
  bookCharacter: { min: 20, where: is('Q3658341'), props: ['P1441', 'P170'] },
  song: { min: 18, where: is('Q134556', 'Q7366', 'Q105543609'), props: ['P175', 'P577'] },
  album: { min: 20, where: is('Q482994', 'Q208569'), props: ['P175', 'P577'] },
  band: { min: 45, where: is('Q215380', 'Q5741069'), props: ['P495', 'P740', 'P571', 'P527'] },
  // Sport
  footballer: { min: 50, where: job('Q937857'), props: [...PLAYER, 'P54'] },
  footballClub: { min: 35, where: is('Q476028'), props: ['P17', 'P115', 'P571'] },
  cricketer: { min: 12, where: job('Q12299841'), props: [...PLAYER] },
  basketballer: { min: 25, where: job('Q3665646'), props: [...PLAYER, 'P54'] },
  tennisPlayer: { min: 25, where: job('Q10833314'), props: [...PLAYER] },
  racer: { min: 22, where: job('Q10841764'), props: [...PLAYER, 'P54'] },
  olympics: { min: 40, where: '?x wdt:P3450 wd:Q159821.', props: ['P276', 'P17', 'P585'] },
  winterOlympics: { min: 40, where: '?x wdt:P3450 wd:Q82414.', props: ['P276', 'P17', 'P585'] },
  worldCupSeason: { min: 40, where: '?x wdt:P3450 wd:Q19317.', props: ['P17', 'P1346', 'P585', 'P580'] },
  // Knowledge
  country: { min: 100, where: is('Q3624078'), props: ['P36', 'P30', 'P38', 'P37', 'P47', 'P610'] },
  city: { min: 110, where: '?x wdt:P1082 ?pop; wdt:P31/wdt:P279? wd:Q515. FILTER(?pop > 300000)', props: ['P17', 'P206'] },
  attraction: { min: 45, where: is('Q570116', 'Q4989906', 'Q33506', 'Q207694', 'Q12280', 'Q483110', 'Q16560', 'Q23413', 'Q44539', 'Q16970', 'Q2977', 'Q839954', 'Q11303'), props: ['P17', 'P131', 'P84'] },
  mountain: { min: 45, where: is('Q8502', 'Q8072'), props: ['P17', 'P30', 'P2044', 'P31'] },
  river: { min: 55, where: is('Q4022'), props: ['P17', 'P30', 'P403'] },
  element: { min: 90, where: is('Q11344'), props: ['P246', 'P1086', 'P61', 'P575'] },
  discovery: { min: 45, where: '?x wdt:P61 ?by.', props: ['P61', 'P575'] },
  moon: { min: 40, where: '?x wdt:P397 ?planet; wdt:P31/wdt:P279? wd:Q2537.', props: ['P397', 'P61', 'P575'] },
  painting: { min: 15, where: is('Q3305213'), props: ['P170', 'P276', 'P195', 'P571'] },
  sculpture: { min: 22, where: is('Q860861', 'Q179700'), props: ['P170', 'P276', 'P17'] },
  battle: { min: 45, where: is('Q178561', 'Q188055', 'Q1261499'), props: ['P585', 'P580', 'P361', 'P17'] },
  deity: { min: 25, where: is('Q22989102', 'Q11688446', 'Q146083', 'Q979507', 'Q16513881', 'Q205985', 'Q190', 'Q178885', 'Q3947010', 'Q1916821'), props: ['P31', 'P22', 'P25', 'P361', 'P1049', 'P2925', 'P2348'] },
  // Rulers, explorers, thinkers, scientists, composers and inventors. Asking for all famous people at once times out.
  historicFigure: { min: 110, where: 'VALUES ?job { wd:Q116 wd:Q11900058 wd:Q4964182 wd:Q169470 wd:Q36834 wd:Q11063 wd:Q170790 wd:Q205375 wd:Q3242115 wd:Q1402561 } ?x wdt:P106 ?job; wdt:P570 ?died.', props: ['P569', 'P570', 'P106', 'P19'] },
  dish: { min: 28, where: '?x wdt:P495 ?from; wdt:P31/wdt:P279* wd:Q2095.', props: ['P495'] },
  dishClass: { min: 28, where: '?x wdt:P495 ?from; wdt:P279* wd:Q2095.', props: ['P495'] },
  language: { min: 25, where: is('Q9143'), props: ['P287', 'P178', 'P571'] },
  company: { min: 65, where: is('Q4830453', 'Q6881511', 'Q891723', 'Q18388277', 'Q1058914', 'Q783794', 'Q786820'), props: ['P112', 'P17', 'P571', 'P159'] },
  software: { min: 55, where: is('Q7397', 'Q166142', 'Q9135', 'Q35127', 'Q3220391', 'Q6368', 'Q1639024', 'Q4182287'), props: ['P178', 'P571', 'P577', 'P112', 'P170'] },
  carModel: { min: 18, where: is('Q3231690'), props: ['P176', 'P571'] },
};
