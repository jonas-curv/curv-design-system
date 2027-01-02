"use client";

import * as React from "react";
import { cn } from "../lib/cn";
import { Button } from "./button";

export interface LoadMoreProps {
  /** How many rows are in the list now. */
  shown: number;
  /** How many there are in all. Left out where it is not known: say `hasMore`. */
  total?: number;
  /** Default: `shown < total`. */
  hasMore?: boolean;
  /** Adds the next rows. A promise that rejects shows the button to try again. */
  onLoadMore: () => unknown;
  /** The rows are on their way, where `onLoadMore` returns no promise. */
  loading?: boolean;
  /** The last try failed, where `onLoadMore` returns no promise. */
  failed?: boolean;
  /** What is counted: "invoices". */
  noun?: string;
  className?: string;
}

/**
 * LoadMore goes under a long list: the next rows load as its end comes near, with the count under the list. A button is
 * there for the keyboard (it shows when it has the focus), where the browser cannot watch the scroll, and after a failure.
 *
 * <LoadMore shown={rows.length} total={total} noun="invoices" onLoadMore={fetchNextPage} />
 */
export function LoadMore({ shown, total, hasMore = total != null && shown < total, onLoadMore, loading, failed, noun, className }: LoadMoreProps) {
  const root = React.useRef<HTMLDivElement>(null);
  const [pending, setPending] = React.useState(false);
  const [broke, setBroke] = React.useState(false);
  const [watches, setWatches] = React.useState(true);
  const busy = React.useRef(false);
  const load = React.useRef(onLoadMore);
  load.current = onLoadMore;
  const working = pending || !!loading;
  const error = broke || !!failed;

  const more = React.useCallback(() => {
    if (busy.current) return;
    setBroke(false);
    const done = (ok: boolean) => {
      busy.current = false;
      setPending(false);
      setBroke(!ok);
    };
    let result: unknown;
    try {
      result = load.current();
    } catch {
      return done(false);
    }
    if (!result || typeof (result as PromiseLike<unknown>).then !== "function") return;
    busy.current = true;
    setPending(true);
    (result as PromiseLike<unknown>).then(() => done(true), () => done(false));
  }, []);

  // Watched anew after each batch: an end still in sight asks for the next one, and one that added nothing is not asked
  // again until it has left the screen and come back.
  React.useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return setWatches(false);
    if (!hasMore || working || error || !root.current) return;
    const observer = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && more(), { rootMargin: "0px 0px 400px 0px" });
    observer.observe(root.current);
    return () => observer.disconnect();
  }, [shown, hasMore, working, error, more]);

  if (!shown && !hasMore) return null;
  const count = [shown.toLocaleString("en-US"), total != null && `of ${total.toLocaleString("en-US")}`, noun].filter(Boolean).join(" ");
  const button = hasMore && !working;
  return (
    <div ref={root} className={cn("flex flex-col items-center gap-2 py-3 text-caption tabular-nums text-muted-foreground", className)}>
      <span role="status">{working ? `${count}, loading` : error ? `${count}, more did not load` : count}</span>
      {button && (
        <Button variant="outline" size="sm" onClick={more} className={cn("max-sm:h-11", !error && watches && "sr-only focus-visible:not-sr-only")}>
          {error ? "Try again" : "Load more"}
        </Button>
      )}
    </div>
  );
}
