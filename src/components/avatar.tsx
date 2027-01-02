import * as React from "react";
import { cn } from "../lib/cn";

/**
 * A person, rendered identically everywhere: a round photo when `src` is given,
 * otherwise initials on plain grey. The thin inside edge keeps the grey disc
 * visible on a grey picked row in dark mode. Use it in table cells, menus,
 * comments, anywhere a person appears, so people never look hand-rolled.
 */
const SIZES = {
  sm: "size-5 text-micro",
  md: "size-7 text-caption",
  lg: "size-9 text-body",
} as const;

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0][0] ?? "";
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase();
}

export interface AvatarProps {
  name: string;
  src?: string;
  size?: keyof typeof SIZES;
  className?: string;
  /** `lazy` in a long list: a photo loads when its row comes near. */
  loading?: "lazy";
}

export function Avatar({ name, src, size = "md", className, loading }: AvatarProps) {
  // A broken or expired photo URL falls back to initials; a new src gets a fresh try.
  const [failed, setFailed] = React.useState<string | null>(null);
  const showImage = Boolean(src) && failed !== src;
  return (
    <span
      title={name}
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-medium",
        !showImage && "bg-secondary text-secondary-foreground outline-1 -outline-offset-1 outline-border",
        SIZES[size],
        className,
      )}
    >
      {showImage ? (
        <img
          src={src}
          alt={name}
          loading={loading}
          referrerPolicy="no-referrer"
          onError={() => setFailed(src ?? null)}
          className="size-full object-cover"
        />
      ) : (
        initials(name)
      )}
    </span>
  );
}

export interface AvatarGroupProps {
  children: React.ReactNode;
  className?: string;
}

/** Overlapping avatars (e.g. a deal team), each ringed in the card colour. */
export function AvatarGroup({ children, className }: AvatarGroupProps) {
  return (
    <div className={cn("flex -space-x-1.5 [&>*]:ring-2 [&>*]:ring-card", className)}>
      {children}
    </div>
  );
}
