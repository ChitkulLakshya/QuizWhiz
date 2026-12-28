export interface QuestionParts {
  /** The question itself, without the code. */
  prose: string;
  code?: string;
}

/** Splits a question that ends in a ``` code block. */
export function splitQuestion(text: string): QuestionParts {
  const match = text.match(/^([\s\S]*?)\n```\w*\n([\s\S]*?)\n?```\s*$/);
  return match ? { prose: match[1].trim(), code: match[2] } : { prose: text };
}

/** For places that only take plain text, such as a spreadsheet. */
export function plainQuestion(text: string): string {
  const { prose, code } = splitQuestion(text);
  return code ? `${prose}\n${code}` : prose;
}
