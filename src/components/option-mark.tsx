import * as React from "react";
import { cn } from "../lib/cn";
import { Avatar } from "./avatar";

/** The picture before an option's name. Nothing given: the name alone. */
export interface OptionPicture {
  /** A person: their photo, round. `null`, or one that does not load, is their initials. Pass it for every person. */
  photo?: string | null;
  /** A brand: its logo. `null`, or one that does not load, is its letter on `color`. Pass it for every brand. */
  logo?: string | null;
  /** Under a brand's letter. Alone, a dot in the color it has in the chart: `CHANNEL_COLOR.amazon`. */
  color?: string;
}

export interface BrandMarkProps {
  name: string;
  logo?: string | null;
  /** Under the letter, when there is no logo. Gray without it. */
  color?: string;
  /** Default 20. */
  size?: number;
  className?: string;
}

/** A brand: its logo, else its letter on its color. Decorative: the name beside it says the same. */
export function BrandMark({ name, logo, color, size = 20, className }: BrandMarkProps) {
  const [failed, setFailed] = React.useState<string | null>(null);
  const shown = !!logo && failed !== logo;
  return (
    <span
      aria-hidden="true"
      data-brand={shown ? "logo" : "letter"}
      className={cn(
        // White under a logo in dark mode too, or a black one is gone. The edge is drawn over it, as on a product's photo.
        // eslint-disable-next-line curv/no-odd-radius -- 6 on a small square, as on a product's photo
        "relative inline-grid shrink-0 place-items-center overflow-hidden rounded-[6px] text-micro font-semibold leading-none",
        // eslint-disable-next-line curv/no-odd-radius -- the same 6
        shown ? "bg-white after:absolute after:inset-0 after:rounded-[6px] after:shadow-[inset_0_0_0_1px_var(--border)]" : color ? "text-white" : "bg-secondary text-secondary-foreground",
        className,
      )}
      // Black on a light color, white on any other. A browser that cannot tell keeps white.
      style={{ width: size, height: size, ...(!shown && color && { background: color, color: `oklch(from ${color} clamp(0, (l - 0.7) * -1000, 1) 0 0)` }) }}
    >
      {shown ? <img src={logo} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(logo)} className="size-full object-contain" /> : (name.trim()[0] ?? "?").toUpperCase()}
    </span>
  );
}

export function OptionMark({ name, photo, logo, color }: OptionPicture & { name: string }) {
  if (photo !== undefined)
    return (
      <span aria-hidden="true" className="inline-flex shrink-0">
        <Avatar name={name} src={photo ?? undefined} size="sm" loading="lazy" />
      </span>
    );
  if (logo !== undefined) return <BrandMark name={name} logo={logo} color={color} />;
  return color ? <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: color }} /> : null;
}

/**
 * On every option of a list: the thin line between the chosen ones and the rest. By CSS, so it is right while the list is
 * searched too, and there is none where either side is empty. Put `data-first` on the chosen ones.
 */
export const AFTER_CHOSEN = "relative [[data-first]+&:not([data-first])]:mt-3 [[data-first]+&:not([data-first])]:before:absolute [[data-first]+&:not([data-first])]:before:inset-x-0 [[data-first]+&:not([data-first])]:before:-top-1.5 [[data-first]+&:not([data-first])]:before:h-px [[data-first]+&:not([data-first])]:before:bg-border";

/** The chosen ones first, both parts in their own order. `chosen` is what was picked when the list opened, never what is now. */
export function chosenFirst<T extends { value: string }>(options: T[], chosen: string[] | null): { options: T[]; isFirst: (value: string) => boolean } {
  const first = new Set(chosen ?? []);
  const top = options.filter((o) => first.has(o.value));
  if (top.length === 0 || top.length === options.length) return { options, isFirst: () => false };
  return { options: [...top, ...options.filter((o) => !first.has(o.value))], isFirst: (value) => first.has(value) };
}

/** `chosenFirst` for a list that is drawn when it opens: the order is set once, so nothing moves under the pointer. */
export function useChosenFirst<T extends { value: string }>(options: T[], picked: string[], on: boolean) {
  const [opened] = React.useState(picked);
  return React.useMemo(() => chosenFirst(options, on ? opened : null), [options, opened, on]);
}

/** A list this long has a search, and stands with its chosen ones first. */
export const LONG_LIST = 8;
