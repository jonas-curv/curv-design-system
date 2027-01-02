"use client";

import * as React from "react";
import { Select as S } from "@base-ui/react/select";
import { cn } from "../lib/cn";
import { AFTER_CHOSEN, chosenFirst as order, OptionMark, type OptionPicture } from "./option-mark";

/**
 * Select — a styled dropdown (base-ui), matching our menus, not the native OS
 * picker. Pass `items` for the option list; the trigger shows the selected label.
 */
export interface SelectOption extends OptionPicture {
  value: string;
  label: string;
}

export interface SelectProps {
  items: SelectOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  id?: string;
  className?: string;
  /** What was picked when the list opened stands first, above a thin line. For a long list of names; off where the order says something. */
  chosenFirst?: boolean;
}

export function Select({
  items,
  value,
  defaultValue,
  onValueChange,
  placeholder = "Select…",
  disabled,
  id,
  className,
  chosenFirst = false,
}: SelectProps) {
  const [own, setOwn] = React.useState(defaultValue);
  const [opened, setOpened] = React.useState<string[] | null>(null);
  const list = React.useMemo(() => order(items, chosenFirst ? opened : null), [items, opened, chosenFirst]);
  return (
    <S.Root
      items={items}
      value={value}
      defaultValue={defaultValue}
      onValueChange={(v) => {
        setOwn(v ?? undefined);
        onValueChange?.(v ?? "");
      }}
      onOpenChange={(open) => {
        const now = value ?? own;
        if (open) setOpened(now ? [now] : []);
      }}
      disabled={disabled}
    >
      <S.Trigger
        id={id}
        className={cn(
          "curv-field flex h-11 sm:h-[var(--curv-field-height)] w-full items-center justify-between gap-2 rounded-[var(--curv-field-radius)] border border-input bg-card px-[var(--curv-field-inset)] text-body text-foreground transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 data-[popup-open]:ring-1 data-[popup-open]:ring-foreground/20",
          className,
        )}
      >
        <S.Value placeholder={placeholder} />
        <S.Icon className="text-muted-foreground">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="m6 9 6 6 6-6" />
          </svg>
        </S.Icon>
      </S.Trigger>
      <S.Portal>
        <S.Positioner side="bottom" align="start" sideOffset={6} alignItemWithTrigger={false} className="z-50 transition-none">
          <S.Popup className="max-h-[min(24rem,var(--available-height))] min-w-[var(--anchor-width)] overflow-y-auto rounded-lg border border-border bg-popover p-1 text-body text-popover-foreground shadow-lg outline-none">
            {list.options.map((it) => (
              <S.Item
                key={it.value}
                value={it.value}
                data-first={list.isFirst(it.value) ? "" : undefined}
                className={cn(AFTER_CHOSEN, "flex cursor-default select-none items-center gap-2 rounded-sm py-1.5 pl-2 pr-8 max-sm:min-h-11 outline-none transition-colors data-[highlighted]:bg-accent data-[selected]:font-medium")}
              >
                <OptionMark name={it.label} photo={it.photo} logo={it.logo} color={it.color} />
                <S.ItemText>{it.label}</S.ItemText>
                <S.ItemIndicator className="absolute right-2 inline-flex text-foreground">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.14" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                </S.ItemIndicator>
              </S.Item>
            ))}
          </S.Popup>
        </S.Positioner>
      </S.Portal>
    </S.Root>
  );
}
