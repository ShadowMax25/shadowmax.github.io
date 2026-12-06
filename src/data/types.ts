export type Block =
  | { t: "p"; text: string }
  | { t: "ul"; items: string[] }
  | { t: "code"; code: string; title?: string }
  | { t: "table"; head: string[]; rows: string[][] }
  | { t: "note"; text: string; kind: "tip" | "warn" };

export interface Section {
  id: string;
  title: string;
  blocks: Block[];
}

export interface Topic {
  id: string;
  num: string;
  title: string;
  badge: string;
  color: string; // tailwind gradient classes
  summary: string;
  sections: Section[];
}

export interface QuizQuestion {
  id: string;
  topic: string;
  text: string;
  code?: string;
  options: string[];
  correct: number;
  explanation: string;
}

export const p = (text: string): Block => ({ t: "p", text });
export const ul = (...items: string[]): Block => ({ t: "ul", items });
export const code = (c: string, title?: string): Block => ({ t: "code", code: c.replace(/^\n/, "").replace(/\s+$/, ""), title });
export const table = (head: string[], ...rows: string[][]): Block => ({ t: "table", head, rows });
export const tip = (text: string): Block => ({ t: "note", text, kind: "tip" });
export const warn = (text: string): Block => ({ t: "note", text, kind: "warn" });
