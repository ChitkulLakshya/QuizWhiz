// Reads the hand-written developer questions in scripts/library/developer/.
//
//   # easy                     level of the questions below
//   Question text
//   ```js                      optional code; js, ts, python, sql and bash are run and
//   ```                        must give the right answer. "```js show" is only shown.
//   ~ create table ...         hidden set-up for SQL
//   = right answer
//   - wrong answer             three of them
//   > Explanation
import { readFileSync } from 'node:fs';

/** Which files each role draws from. Topics in several roles are meant to repeat. */
export const ROLES = {
  frontend: ['html', 'css', 'javascript', 'typescript', 'react'],
  backend: ['http', 'server', 'sql', 'python'],
  fullstack: ['javascript', 'typescript', 'react', 'http', 'server', 'sql', 'system', 'devops'],
  'data-analyst': ['data', 'sql', 'python'],
  'data-engineer': ['dataeng', 'sql', 'python'],
  'ai-analyst': ['ai', 'data', 'sql'],
  'ai-engineer': ['ai', 'python', 'system'],
  security: ['security', 'http', 'server'],
  devops: ['devops', 'http', 'system'],
};
export const SKILLS = [...new Set(Object.values(ROLES).flat())];

export function readSkill(skill) {
  const text = readFileSync(new URL(`./developer/${skill}.txt`, import.meta.url), 'utf8');
  const questions = [];
  let level = null;
  for (const block of text.split(/\n(?=# )/).flatMap((part) => {
    const [, name, rest] = part.match(/^# (easy|medium|hard)\n([\s\S]*)$/) ?? [];
    if (!name) throw new Error(`${skill}: a section must start with "# easy", "# medium" or "# hard"`);
    return [{ level: name }, ...rest.trim().split(/(?<=\n> .*)\n\n/)];
  })) {
    if (block.level) { level = block.level; continue; }
    const code = block.match(/\n```(\w+)( show)?\n([\s\S]*?)\n```(?=\n)/);
    const lines = (code ? block.replace(code[0], '') : block).split('\n');
    const take = (mark) => lines.filter((l) => l.startsWith(`${mark} `)).map((l) => l.slice(2));
    const [prompt, ...right] = [lines[0], ...take('=')];
    const why = take('>');
    if (right.length !== 1 || take('-').length !== 3 || why.length !== 1 || lines.length !== 6 + take('~').length) throw new Error(`${skill}: cannot read "${prompt}"`);
    questions.push({
      skill,
      level,
      prompt,
      code: code && { language: code[1], text: code[3], run: !code[2], setup: take('~').join('\n') },
      question: code ? `${prompt}\n\`\`\`${code[1]}\n${code[3]}\n\`\`\`` : prompt,
      correct: right[0],
      wrong: take('-'),
      why: why[0],
    });
  }
  return questions;
}

export const readRole = (role) => (ROLES[role] ?? []).flatMap(readSkill);
