"use client";

import * as React from "react";
import { DayPicker } from "react-day-picker";
import { cn } from "../lib/cn";
import { usePhone } from "../lib/use-phone";
import { Button } from "./button";
import { CALENDAR, CalendarArrow } from "./day-range-panel";
import { Glyph } from "./glyphs";
import { RowPanel } from "./row-panel";

// A date in a form, on our own calendar. The value is held by a real `<input type="date">` that is never seen, so a name,
// a form post and reset, `min`, `max`, `required`, a ref and `onChange` are the browser's own. What is seen and typed in
// is a text field beside it. A day is "2027-01-31" from end to end: no clock and no time zone can move it.

export interface DateFieldProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "defaultValue" | "min" | "max" | "step" | "list" | "size" | "width" | "height"> {
  /** "2027-01-31", or "" for none. */
  value?: string;
  defaultValue?: string;
  /** As on a date input: `event.target.value` is "yyyy-mm-dd" or "". */
  onChange?: React.ChangeEventHandler<HTMLInputElement>;
  /** The first day that can be picked, "2027-01-01". */
  min?: string;
  max?: string;
  /** On the box around the field: width, height, space around it. */
  className?: string;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pad = (n: number, width = 2) => String(n).padStart(width, "0");

/** "yyyy-mm-dd" for a day that exists, else "". */
function keyOf(year: number, month: number, day: number): string {
  if (year < 1 || year > 9999 || month < 1 || month > 12 || day < 1) return "";
  const last = new Date(Date.UTC(2000, month, 0));
  last.setUTCFullYear(year, month, 0);
  return day > last.getUTCDate() ? "" : `${pad(year, 4)}-${pad(month)}-${pad(day)}`;
}
const parts = (key: string) => key.split("-").map(Number) as [number, number, number];
const valid = (key: string | undefined | null): string => (key && /^\d{4}-\d\d-\d\d$/.test(key) ? keyOf(...parts(key)) : "");
/** "Jan 31, 2027". */
const written = (key: string) => {
  if (!key) return "";
  const [year, month, day] = parts(key);
  return `${MONTHS[month - 1]} ${day}, ${year}`;
};
/** The day as the calendar holds it: noon where the reader is, so no clock change moves it. */
const dateOf = (key: string) => {
  const [year, month, day] = parts(key);
  const date = new Date(2000, 0, 1, 12);
  date.setFullYear(year, month - 1, day);
  return date;
};
const keyFrom = (date: Date) => keyOf(date.getFullYear(), date.getMonth() + 1, date.getDate());

const monthOf = (word: string) => MONTHS.findIndex((m) => word.toLowerCase().startsWith(m.toLowerCase()) && "january february march april may june july august september october november december".split(" ").some((full) => full.startsWith(word.toLowerCase()))) + 1;

/** What was typed as a day: "2027-01-31", "1/31/2027", "1/31/27", "Jan 31, 2027", "31 January 2027", "Jan 31". "" when it is none. */
export function readDate(typed: string, now = new Date()): string {
  const text = typed.trim().replace(/\s+/g, " ");
  const year = (y: string | undefined) => (y === undefined ? now.getFullYear() : y.length === 4 ? Number(y) : y.length === 2 ? (Number(y) < 70 ? 2000 : 1900) + Number(y) : 0);
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text);
  if (m) return keyOf(Number(m[1]), Number(m[2]), Number(m[3]));
  m = /^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2}|\d{4}))?$/.exec(text);
  if (m) return keyOf(year(m[3]), Number(m[1]), Number(m[2]));
  m = /^([a-z]+)\.? (\d{1,2})(?:,? ?(\d{2}|\d{4}))?$/i.exec(text);
  if (m) return keyOf(year(m[3]), monthOf(m[1]!), Number(m[2]));
  m = /^(\d{1,2}) ([a-z]+)\.?(?:,? (\d{2}|\d{4}))?$/i.exec(text);
  if (m) return keyOf(year(m[3]), monthOf(m[2]!), Number(m[1]));
  return "";
}
/** Typed to the end, with its year in four figures: taken at once, as a date input does. */
const complete = (text: string) => /^\s*(\d{4}-\d\d-\d\d|.*\D\d{4})\s*$/.test(text);

const setNative = (node: HTMLInputElement, value: string) => Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(node, value);

const CALENDAR_OF_ONE = {
  ...CALENDAR,
  dropdowns: "flex items-center gap-2",
  dropdown_root: "relative inline-flex h-8 items-center rounded-sm border border-input bg-card px-2 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring max-sm:h-11",
  dropdown: "absolute inset-0 w-full cursor-pointer opacity-0",
  caption_label: "inline-flex items-center gap-1 text-body font-semibold",
  month_caption: "flex h-8 items-center justify-center max-sm:h-11",
  nav: "absolute inset-x-0 top-0 z-1 flex h-8 items-center justify-between max-sm:h-11 [&>button]:pointer-events-auto pointer-events-none",
  selected: "[&>button]:bg-data-1 [&>button]:font-medium [&>button]:text-card [&>button:hover]:bg-data-1",
};

const INPUT = "h-full w-full min-w-0 rounded-[var(--curv-field-radius)] bg-transparent px-[var(--curv-field-inset)] text-base tabular-nums text-foreground outline-none placeholder:text-muted-foreground/70 disabled:cursor-not-allowed sm:text-body";
const BOX = "curv-field relative flex h-11 w-full min-w-0 items-center rounded-[var(--curv-field-radius)] border border-input bg-card text-foreground transition has-[input:focus]:ring-1 has-[input:focus]:ring-foreground/20 contrast-more:has-[input:focus]:ring-2 contrast-more:has-[input:focus]:ring-ring has-[input:disabled]:opacity-50 has-[input[aria-invalid=true]]:border-verdict-red sm:h-[var(--curv-field-height)]";

/**
 * DateField: `<input type="date">` on our own calendar. `value` and `onChange` are "yyyy-mm-dd". A date can be typed;
 * emptying the field clears it. The calendar opens from its button (or the arrow down key), and on a phone from a tap
 * anywhere on the field, as a sheet. What cannot be read stays in the field, marked, and holds a form back: the value
 * before it is kept, never a guess.
 */
export const DateField = React.forwardRef<HTMLInputElement, DateFieldProps>(function DateField(
  { value, defaultValue, onChange, onBlur, onFocus, onKeyDown, onKeyUp, onClick, onInvalid, min, max, name, form, required, disabled, readOnly, id, className, autoFocus, placeholder = "mm/dd/yyyy", "aria-invalid": ariaInvalid, style, ...rest },
  ref,
) {
  const held = React.useRef<HTMLInputElement>(null);
  const seen = React.useRef<HTMLInputElement>(null);
  const box = React.useRef<HTMLSpanElement>(null);
  const panel = React.useRef<HTMLDivElement>(null);
  const button = React.useRef<HTMLButtonElement>(null);
  const phone = usePhone();
  const [open, setOpen] = React.useState(false);
  const openRef = React.useRef(open);
  openRef.current = open;
  // The day held, as the hidden input has it.
  const [day, setDay] = React.useState(() => valid(value ?? (defaultValue as string | undefined)));
  // What is being typed. Null: the field shows the day held.
  const [draft, setDraft] = React.useState<string | null>(null);
  const sync = React.useCallback(() => {
    const node = held.current;
    if (node) setDay(node.value);
  }, []);
  // A new value from the page, or one the browser restored, is the one to show.
  React.useLayoutEffect(sync);
  const was = React.useRef(day);
  React.useLayoutEffect(() => {
    if (was.current === day) return;
    was.current = day;
    setDraft(null);
  }, [day]);

  const low = valid(min);
  const high = valid(max);
  /** Why the field holds a form back, or "". */
  const trouble = (text: string | null, key: string) => {
    if (text !== null && text.trim() && !readDate(text)) return "Enter a date";
    if (key && low && key < low) return `Pick ${written(low)} or later`;
    if (key && high && key > high) return `Pick ${written(high)} or earlier`;
    return "";
  };
  const problem = trouble(draft, day);
  React.useLayoutEffect(() => {
    seen.current?.setCustomValidity(problem);
  }, [problem]);

  /** Puts a day in the hidden input and tells the page, as picking in a date input does. */
  const put = (key: string) => {
    const node = held.current;
    if (!node || node.value === key) return;
    setNative(node, key);
    const now = node.value;
    node.dispatchEvent(new Event("input", { bubbles: true }));
    node.dispatchEvent(new Event("change", { bubbles: true }));
    was.current = now;
    setDay(now);
    // A page that keeps its own value puts it back: show what is really there.
    queueMicrotask(sync);
  };
  /** Takes what was typed. Empty clears; what cannot be read stays in the field and changes nothing. */
  const take = (text: string) => {
    if (disabled || readOnly) return;
    const key = text.trim() ? readDate(text) : "";
    if (text.trim() && !key) {
      seen.current?.setCustomValidity("Enter a date");
      return;
    }
    put(key);
    seen.current?.setCustomValidity(trouble(null, key));
    setDraft(null);
  };
  const type = (text: string) => {
    setDraft(text);
    const key = complete(text) ? readDate(text) : "";
    if (!key || readOnly) return;
    put(key);
  };

  // The page's ref is the date input itself. What would touch it goes to what is seen.
  React.useImperativeHandle(ref, () => {
    const node = held.current!;
    node.focus = (options) => seen.current?.focus(options);
    node.blur = () => seen.current?.blur();
    node.select = () => seen.current?.select();
    node.showPicker = () => setOpen(true);
    node.scrollIntoView = (to) => box.current?.scrollIntoView(to);
    return node;
  }, []);

  React.useLayoutEffect(() => {
    const node = held.current;
    if (!node) return;
    // A value set by hand on the ref (a form library) shows as well.
    const own = Object.getOwnPropertyDescriptor(node, "value") ?? Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!;
    Object.defineProperty(node, "value", {
      configurable: true,
      enumerable: own.enumerable,
      get: () => own.get!.call(node),
      set: (next) => {
        own.set!.call(node, next);
        queueMicrotask(sync);
      },
    });
    const reset = (event: Event) => {
      if (event.target !== node.form) return;
      // After the browser has put the fields back, unless the page stopped it.
      setTimeout(() => {
        if (event.defaultPrevented) return;
        setDraft(null);
        sync();
      });
    };
    document.addEventListener("reset", reset);
    return () => document.removeEventListener("reset", reset);
  }, [sync]);

  /** An event of the seen field, as the page expects it: its target is the date input. */
  const asDate = <E extends React.SyntheticEvent>(event: E): E =>
    Object.create(event, { target: { value: held.current }, currentTarget: { value: held.current } }) as E;

  // The field, its button and its calendar are one control: the page hears one focus and one blur.
  const inside = React.useRef(false);
  const left = React.useRef<React.FocusEvent<HTMLInputElement> | null>(null);
  const within = (node: EventTarget | null) => node instanceof Node && (!!box.current?.contains(node) || !!panel.current?.contains(node));
  const gone = (event: React.FocusEvent<HTMLInputElement>) => {
    inside.current = false;
    onBlur?.(asDate(event));
  };
  const blur = (event: React.FocusEvent<HTMLInputElement>) => {
    if (within(event.relatedTarget)) return;
    event.persist();
    left.current = event;
    if (!openRef.current) gone(event);
  };
  const focus = (event: React.FocusEvent<HTMLInputElement>) => {
    if (inside.current) return;
    inside.current = true;
    onFocus?.(asDate(event));
  };
  const show = (next: boolean) => {
    if (next && (disabled || readOnly)) return;
    setOpen(next);
    openRef.current = next;
    if (next) return;
    // After the popover has put the focus back, so a field still held hears no blur.
    setTimeout(() => {
      if (inside.current && left.current && !openRef.current && !within(document.activeElement)) gone(left.current);
    }, 250);
  };
  /** A day chosen in the calendar: it is taken, the calendar closes and the keyboard is back in the field. */
  const choose = (key: string) => {
    setDraft(null);
    put(key);
    seen.current?.setCustomValidity(trouble(null, key));
    show(false);
    // On a phone the sheet hands the focus back to its button; a field would call the keyboard up.
    if (!phone) seen.current?.focus();
  };

  const text = draft ?? written(day);
  const today = keyFrom(new Date());
  const off = !!disabled || !!readOnly;
  const key = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" && draft !== null) take(draft);
    if (event.key === "ArrowDown" && !off) {
      event.preventDefault();
      show(true);
    }
    // Escape gives up what was typed before it closes anything around the field.
    if (event.key === "Escape" && draft !== null) {
      event.preventDefault();
      event.stopPropagation();
      setDraft(null);
    }
    onKeyDown?.(asDate(event));
  };

  return (
    <span ref={box} data-date-field="" className={cn(BOX, className)} style={style}>
      <input
        {...rest}
        ref={seen}
        id={id}
        type="text"
        form={form}
        autoComplete="off"
        autoFocus={autoFocus}
        // A finger opens the calendar, not the keyboard: a date is typed in the sheet.
        inputMode={phone ? "none" : undefined}
        placeholder={placeholder}
        required={required}
        disabled={disabled}
        readOnly={readOnly}
        value={text}
        aria-invalid={problem && (draft === null || readDate(draft)) ? true : ariaInvalid}
        // The page hears of a day from the date input, never of the letters on the way.
        onInput={(event) => event.stopPropagation()}
        onChange={(event) => {
          event.stopPropagation();
          type(event.target.value);
        }}
        onBlur={(event) => {
          if (draft !== null) take(draft);
          blur(event);
        }}
        onFocus={focus}
        onKeyDown={key}
        onKeyUp={onKeyUp && ((event) => onKeyUp(asDate(event)))}
        onClick={(event) => {
          if (phone) show(true);
          onClick?.(asDate(event));
        }}
        onInvalid={onInvalid && ((event) => onInvalid(asDate(event)))}
        className={INPUT}
      />
      <input
        ref={held}
        type="date"
        tabIndex={-1}
        aria-hidden
        data-date-value=""
        name={name}
        form={form}
        min={min}
        max={max}
        required={required}
        disabled={disabled}
        readOnly={readOnly}
        {...(value !== undefined ? { value } : { defaultValue })}
        onChange={onChange ?? (() => {})}
        onFocus={() => seen.current?.focus()}
        className="pointer-events-none absolute! bottom-0 left-0 h-px! min-h-0! w-px! border-0! p-0! opacity-0!"
      />
      <RowPanel
        open={open}
        onOpenChange={show}
        anchor={box}
        align="start"
        title="Date"
        className="w-auto max-w-[var(--available-width)] p-3"
        trigger={
          <button
            ref={button}
            type="button"
            aria-label="Open calendar"
            disabled={off}
            // The field keeps the focus until the calendar takes it, also where a press gives a button none.
            onMouseDown={(event) => event.preventDefault()}
            onBlur={(event) => blur(event as unknown as React.FocusEvent<HTMLInputElement>)}
            onFocus={(event) => focus(event as unknown as React.FocusEvent<HTMLInputElement>)}
            className="grid h-full w-11 shrink-0 place-items-center rounded-md text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:pointer-events-none sm:w-9"
          >
            <Glyph name="calendar" size={16} />
          </button>
        }
      >
        <div ref={panel} onBlur={(event) => blur(event as unknown as React.FocusEvent<HTMLInputElement>)} className="flex flex-col gap-2">
          {phone && (
            <input
              type="text"
              aria-label="Type a date"
              placeholder={placeholder}
              autoComplete="off"
              enterKeyHint="done"
              value={text}
              onInput={(event) => event.stopPropagation()}
              onChange={(event) => {
                event.stopPropagation();
                type(event.target.value);
              }}
              onBlur={() => draft !== null && take(draft)}
              onKeyDown={(event) => {
                if (event.key !== "Enter") return;
                event.preventDefault();
                if (draft === null || !draft.trim() || readDate(draft)) {
                  if (draft !== null) take(draft);
                  show(false);
                }
              }}
              aria-invalid={draft !== null && !!draft.trim() && !readDate(draft)}
              className="h-11 w-full rounded-md border border-input bg-card px-3 text-base tabular-nums outline-none focus:ring-1 focus:ring-foreground/20 contrast-more:focus:ring-2 contrast-more:focus:ring-ring aria-invalid:border-verdict-red"
            />
          )}
          <Calendar day={day} min={low} max={high} today={today} onChoose={choose} />
          <div className="flex items-center justify-between gap-2 border-t border-border pt-2">
            <Button variant="outline" size="sm" className="max-sm:h-11" disabled={(!!low && today < low) || (!!high && today > high)} onClick={() => choose(today)}>
              Today
            </Button>
            {!required && day && (
              <Button variant="ghost" size="sm" className="max-sm:h-11" onClick={() => choose("")}>
                Clear
              </Button>
            )}
          </div>
        </div>
      </RowPanel>
    </span>
  );
});

/** One month, with the month and the year to jump by. The arrows of the keyboard walk the days. */
function Calendar({ day, min, max, today, onChoose }: { day: string; min: string; max: string; today: string; onChoose: (key: string) => void }) {
  // Where it opens: the day held, else today, inside the days that can be picked.
  const start = day || (min && today < min ? min : max && today > max ? max : today);
  const [month, setMonth] = React.useState(() => dateOf(start));
  const year = Number(today.slice(0, 4));
  const first = min || `${pad(Math.min(year - 100, Number(start.slice(0, 4))), 4)}-01-01`;
  const last = max || `${pad(Math.max(year + 20, Number(start.slice(0, 4))), 4)}-12-31`;
  return (
    <DayPicker
      mode="single"
      selected={day ? dateOf(day) : undefined}
      onDayClick={(date, modifiers) => !modifiers.disabled && onChoose(keyFrom(date))}
      month={month}
      onMonthChange={setMonth}
      autoFocus
      captionLayout="dropdown"
      startMonth={dateOf(first)}
      endMonth={dateOf(last)}
      disabled={[...(min ? [{ before: dateOf(min) }] : []), ...(max ? [{ after: dateOf(max) }] : [])]}
      showOutsideDays={false}
      components={{ Chevron: CalendarArrow }}
      classNames={CALENDAR_OF_ONE}
    />
  );
}
