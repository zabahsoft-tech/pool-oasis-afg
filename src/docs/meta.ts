// Shared structure of the help center. Each locale file provides title + body
// per topic id below.

export type TopicId = string;
export type SectionId = string;

export type DocsSection = {
  id: SectionId;
  topics: TopicId[];
};

export const DOCS_SECTIONS: DocsSection[] = [
  { id: "start", topics: ["overview", "signin", "roles"] },
  { id: "customer", topics: ["booking", "memberships", "wallet", "cust-notif"] },
  { id: "reception", topics: ["checkin", "lockers", "cashbox"] },
  { id: "shop", topics: ["pos", "stock", "expenses", "money-dividends"] },
  { id: "admin", topics: ["tenant-settings", "customers", "plans", "reports", "announcements", "notif-prefs", "support"] },
  { id: "super", topics: ["tenants", "platform-plans", "health", "broadcast", "impersonation"] },
  { id: "notifications", topics: ["events", "channels", "preferences"] },
  { id: "telegram", topics: ["bot-commands", "link-account"] },
  { id: "errors", topics: ["retry", "offline", "not-found"] },
  { id: "faq", topics: ["faq-general", "faq-billing"] },
];

export function findTopic(sectionId: string, topicId: string) {
  const s = DOCS_SECTIONS.find((x) => x.id === sectionId);
  if (!s || !s.topics.includes(topicId)) return null;
  return { sectionId, topicId };
}

export const DEFAULT_TOPIC = { sectionId: "start", topicId: "overview" };
