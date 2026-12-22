import { useId } from "react";
import type * as React from "react";
import { cn } from "@/lib/utils";
import {
  Select as BaseSelect,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/ui/select";
import { FormItem, type FormItemProps } from "./FormItem";

export interface SelectOption {
  value: string;
  label: React.ReactNode;
  /** Options with the same group are shown together under that heading. */
  group?: string;
  disabled?: boolean;
}

export interface SelectProps extends FormItemProps {
  options: SelectOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  id?: string;
  name?: string;
  className?: string;
  wrapperClassName?: string;
  /** sm 28px, default 32px, lg 40px (Ant Design "large"). Defaults to lg. */
  size?: "sm" | "default" | "lg";
}

// Radix Select does not allow "" as an item value, so "" (e.g. "All") is mapped to this.
const EMPTY = "__empty__";
const toInner = (v?: string) => (v === "" ? EMPTY : v);
const toOuter = (v: string) => (v === EMPTY ? "" : v);

/** Dropdown with label, hint and error. `onChange` gets the selected value. */
export function Select({
  options,
  value,
  defaultValue,
  onChange,
  placeholder,
  disabled,
  id,
  name,
  className,
  wrapperClassName,
  size = "lg",
  label,
  hint,
  error,
  required,
}: SelectProps) {
  const autoId = useId();
  const selectId = id ?? name ?? autoId;

  const ungrouped = options.filter((o) => !o.group);
  const groups = [...new Set(options.flatMap((o) => o.group ?? []))];

  const item = (o: SelectOption) => (
    <SelectItem key={o.value} value={toInner(o.value)!} disabled={o.disabled}>
      {o.label}
    </SelectItem>
  );

  return (
    <FormItem
      label={label}
      hint={hint}
      error={error}
      required={required}
      htmlFor={selectId}
      className={wrapperClassName}
    >
      <BaseSelect
        value={toInner(value)}
        defaultValue={toInner(defaultValue)}
        onValueChange={(v) => onChange?.(toOuter(v))}
        disabled={disabled}
        name={name}
        required={required}
      >
        <SelectTrigger
          size={size}
          id={selectId}
          aria-invalid={!!error || undefined}
          className={cn("w-full", className)}
        >
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {ungrouped.map(item)}
          {groups.map((g) => (
            <SelectGroup key={g}>
              <SelectLabel>{g}</SelectLabel>
              {options.filter((o) => o.group === g).map(item)}
            </SelectGroup>
          ))}
        </SelectContent>
      </BaseSelect>
    </FormItem>
  );
}
