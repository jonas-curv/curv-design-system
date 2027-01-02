import * as React from "react";
import { cn } from "../lib/cn";
import { topicLook, type Topic, type TopicState, type TopicTone } from "../lib/topics";
import { Avatar } from "./avatar";
import { TOPIC_GLYPHS, type TopicGlyph } from "./topic-glyphs";

const fill = (tone: TopicTone): React.CSSProperties => ({
  backgroundImage: `linear-gradient(180deg, var(--topic-${tone}), var(--topic-${tone}-end))`,
});

function Shape({ name, size }: { name: TopicGlyph; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
      <path d={TOPIC_GLYPHS[name]} />
    </svg>
  );
}

export interface TopicIconProps {
  topic: Topic;
  /** Late, broken or done. Changes the color, never the icon. */
  state?: TopicState;
  /** `default` 36, `sm` 28 in a 44 row, `lg` 48 for an empty state. */
  size?: "sm" | "default" | "lg";
  className?: string;
}

const TILE = { sm: "size-7 rounded-sm", default: "size-9 rounded-md", lg: "size-12 rounded-lg" } as const;
const SHAPE = { sm: 16, default: 20, lg: 27 } as const;

/**
 * What something is about: a white shape on a solid color tile. The topic picks
 * both (lib/topics), so the same subject looks the same in every OS. For
 * notifications, feeds, system links and `QuickActions`. Other buttons, menus and
 * navigation keep the thin line icons. Decorative: the text beside it says the same.
 */
export function TopicIcon({ topic, state, size = "default", className }: TopicIconProps) {
  const look = topicLook(topic, state);
  return (
    <span
      aria-hidden="true"
      data-topic={topic}
      data-tone={look.tone}
      style={fill(look.tone)}
      className={cn("flex shrink-0 items-center justify-center text-white", TILE[size], className)}
    >
      <Shape name={look.glyph} size={SHAPE[size]} />
    </span>
  );
}

export interface TopicPersonProps {
  /** Who did it. Initials when there is no photo. */
  name: string;
  src?: string;
  topic: Topic;
  state?: TopicState;
  className?: string;
}

/**
 * A person did it: their photo, with the topic as a small badge. Use it when one
 * person is behind the row; the system or a group is a `TopicIcon`.
 */
export function TopicPerson({ name, src, topic, state, className }: TopicPersonProps) {
  const look = topicLook(topic, state);
  return (
    <span aria-hidden="true" data-topic={topic} data-tone={look.tone} className={cn("relative block size-9 shrink-0", className)}>
      <Avatar name={name} src={src} size="lg" />
      <span style={fill(look.tone)} className="absolute -bottom-1 -right-1.5 flex size-4.5 items-center justify-center rounded-full text-white ring-2 ring-popover">
        <Shape name={look.glyph} size={11} />
      </span>
    </span>
  );
}
