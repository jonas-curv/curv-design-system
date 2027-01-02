"use client";

import * as React from "react";
import { cn } from "../lib/cn";

export interface NameCellProps {
  name: React.ReactNode;
  /** A small mark before the name: a `ChannelMark`. */
  mark?: React.ReactNode;
  /** A product's photo, 32 square. `null` (or a photo that does not load) draws a package: pass it for every product. */
  photo?: string | null;
  /** `"photo"`: a mark takes a photo's place, so the names line up ("Other" under products). Default with `photo`. */
  column?: "photo";
  className?: string;
}

/**
 * NameCell: what a table row is about, with its logo or photo before the name. A long name takes two lines and is never
 * cut. The row stays 44.
 *
 * <NameCell name="Shopify" mark={<ChannelMark channel="shopify" />} />
 * <NameCell name="Desk lamp" photo={photos["desk-lamp"] ?? null} />
 */
export function NameCell({ name, mark, photo, column, className }: NameCellProps) {
  const wide = column === "photo" || photo !== undefined;
  return (
    // eslint-disable-next-line curv/no-odd-spacing -- 10 between a photo and its name, as the owner approved it
    <span className={cn("flex items-center gap-2.5 font-medium", className)}>
      {photo !== undefined ? <Photo src={photo} /> : <span className={cn("grid shrink-0 place-items-center", wide ? "size-8" : "size-4.5")}>{mark}</span>}
      {/* Breaks between words. Inside one only when a word alone is too long, so a tight table scrolls before "Shopify" splits. */}
      <span className="whitespace-normal leading-[18px] [overflow-wrap:break-word]">{name}</span>
    </span>
  );
}

function Photo({ src }: { src: string | null }) {
  const [failed, setFailed] = React.useState<string | null>(null);
  const shown = !!src && failed !== src;
  return (
    // The ring is drawn over the photo, so a white photo still has an edge.
    // eslint-disable-next-line curv/no-odd-radius -- 6 on a 32 photo, as the owner approved it
    <span data-photo={shown ? "photo" : "none"} className="relative grid size-8 shrink-0 place-items-center overflow-hidden rounded-[6px] bg-card after:absolute after:inset-0 after:rounded-[6px] after:shadow-[inset_0_0_0_1px_var(--border)]">
      {shown ? (
        <img src={src} alt="" referrerPolicy="no-referrer" onError={() => setFailed(src)} className="size-full object-cover" />
      ) : (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="text-muted-foreground">
          <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16ZM3.3 7l8.7 5 8.7-5M12 22V12" />
        </svg>
      )}
    </span>
  );
}
