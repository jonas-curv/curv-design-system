import type { TopicGlyph } from "../components/topic-glyphs";

/**
 * What a notification, a feed row or a system link is about. One topic has one
 * icon and one color in every OS, so an app names the topic and never picks an
 * icon or a color itself. A subject that is missing is added here, once.
 */
export type TopicTone = "work" | "money" | "approval" | "data" | "away" | "news" | "log" | "late" | "problem" | "done";

/** Where the topic stands. It changes the color, never the icon. */
export type TopicState = "late" | "problem" | "done";

interface TopicLook {
  label: string;
  glyph: TopicGlyph;
  tone: TopicTone;
}

export const TOPICS = {
  // Work someone has to pick up.
  tasks: { label: "Tasks", glyph: "alarm", tone: "work" },
  mentions: { label: "Mentions", glyph: "at", tone: "work" },
  messages: { label: "Messages", glyph: "chats-circle", tone: "work" },
  calls: { label: "Calls", glyph: "phone", tone: "work" },
  deals: { label: "Deals", glyph: "briefcase", tone: "work" },
  leads: { label: "Leads", glyph: "funnel", tone: "work" },
  design: { label: "Design", glyph: "paint-brush", tone: "work" },
  send: { label: "To send", glyph: "paper-plane-tilt", tone: "work" },
  hiring: { label: "Hiring", glyph: "user-plus", tone: "work" },
  onboarding: { label: "Onboarding", glyph: "hand-waving", tone: "work" },
  career: { label: "Career", glyph: "medal", tone: "work" },
  handover: { label: "Handovers", glyph: "user-switch", tone: "work" },
  goals: { label: "Goals", glyph: "target", tone: "work" },
  creatives: { label: "Creatives", glyph: "film-slate", tone: "work" },
  feedback: { label: "Feedback", glyph: "chat-text", tone: "work" },
  help: { label: "Help", glyph: "lifebuoy", tone: "work" },
  // Money going back or out.
  refunds: { label: "Refunds", glyph: "hand-coins", tone: "money" },
  expenses: { label: "Expenses", glyph: "receipt", tone: "money" },
  escalations: { label: "Escalations", glyph: "warning", tone: "money" },
  // A decision or a signature.
  approvals: { label: "Approvals", glyph: "seal-check", tone: "approval" },
  checks: { label: "Checks", glyph: "eye", tone: "approval" },
  documents: { label: "Documents", glyph: "pen-nib", tone: "approval" },
  // Goods and figures.
  payments: { label: "Payments", glyph: "credit-card", tone: "data" },
  prices: { label: "Prices", glyph: "tag", tone: "data" },
  forecast: { label: "Forecast", glyph: "chart-bar", tone: "data" },
  samples: { label: "Samples", glyph: "package", tone: "data" },
  photos: { label: "Photos", glyph: "images", tone: "data" },
  production: { label: "Production", glyph: "factory", tone: "data" },
  shipping: { label: "Shipping", glyph: "truck", tone: "data" },
  equipment: { label: "Equipment", glyph: "laptop", tone: "data" },
  listings: { label: "Listings", glyph: "storefront", tone: "data" },
  reviews: { label: "Reviews", glyph: "star", tone: "data" },
  reservations: { label: "Reservations", glyph: "stack", tone: "data" },
  // People away.
  time_off: { label: "Time off", glyph: "island", tone: "away" },
  travel: { label: "Travel", glyph: "airplane-tilt", tone: "away" },
  // The system itself.
  whats_new: { label: "What’s new", glyph: "rocket-launch", tone: "news" },
  wins: { label: "Wins", glyph: "trophy", tone: "news" },
  referrals: { label: "Referrals", glyph: "handshake", tone: "news" },
  changelog: { label: "Changelog", glyph: "scroll", tone: "log" },
  guides: { label: "Guides", glyph: "book-open", tone: "log" },
  people: { label: "People", glyph: "users", tone: "log" },
  holds: { label: "Holds", glyph: "pause-circle", tone: "log" },
  locks: { label: "Locked", glyph: "lock", tone: "log" },
  health: { label: "Health", glyph: "heartbeat", tone: "done" },
  clear: { label: "All clear", glyph: "check-circle", tone: "done" },
  other: { label: "Notification", glyph: "bell", tone: "log" },
} as const satisfies Record<string, TopicLook>;

export type Topic = keyof typeof TOPICS;

/** The icon and color of a topic where it stands. */
export function topicLook(topic: Topic, state?: TopicState): TopicLook {
  const look: TopicLook = TOPICS[topic];
  return state ? { ...look, tone: state } : look;
}
