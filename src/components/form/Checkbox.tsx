import { useId } from "react";
import type * as React from "react";
import { Checkbox as BaseCheckbox } from "@/ui/checkbox";
import { Field, FieldContent, FieldDescription, FieldLabel } from "@/ui/field";

export interface CheckboxProps {
  label?: React.ReactNode;
  description?: React.ReactNode;
  checked?: boolean;
  defaultChecked?: boolean;
  onChange?: (checked: boolean) => void;
  disabled?: boolean;
  id?: string;
  name?: string;
  className?: string;
}

/** Checkbox with an optional label and description. `onChange` gets true/false. */
export function Checkbox({
  label,
  description,
  onChange,
  id,
  className,
  ...props
}: CheckboxProps) {
  const autoId = useId();
  const checkboxId = id ?? props.name ?? autoId;

  return (
    <Field orientation="horizontal" className={className}>
      <BaseCheckbox
        id={checkboxId}
        onCheckedChange={(v) => onChange?.(v === true)}
        {...props}
      />
      {(label || description) && (
        <FieldContent>
          {label && (
            <FieldLabel htmlFor={checkboxId} className="font-normal">
              {label}
            </FieldLabel>
          )}
          {description && <FieldDescription>{description}</FieldDescription>}
        </FieldContent>
      )}
    </Field>
  );
}
