export type Block =
  | { type: "p"; text: string }
  | { type: "h"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "note"; text: string }
  | { type: "code"; text: string }
  | { type: "kbd"; keys: string[]; text?: string };

export type Topic = { title: string; summary?: string; body: Block[] };
export type LocaleContent = {
  sections: Record<string, { title: string; description?: string }>;
  topics: Record<string, Topic>;
};
