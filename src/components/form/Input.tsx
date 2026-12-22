import { useId, useState } from "react";
import type * as React from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { Input as BaseInput } from "@/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/ui/input-group";
import { FormItem, type FormItemProps } from "./FormItem";

export interface InputProps
  extends Omit<React.ComponentProps<"input">, "size">, FormItemProps {
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  /** Class for the outer field (label + control + error). */
  wrapperClassName?: string;
  /** sm 28px, default 32px, lg 40px (Ant Design "large"). Defaults to lg. */
  size?: "sm" | "default" | "lg";
}

/**
 * Text input with label, hint, error and icons.
 * Works with react-hook-form `register()`. Password inputs get a show/hide button.
 */
export function Input({
  label,
  hint,
  error,
  leftIcon,
  rightIcon,
  wrapperClassName,
  size = "lg",
  className,
  type,
  id,
  ...props
}: InputProps) {
  const autoId = useId();
  const inputId = id ?? props.name ?? autoId;
  const [visible, setVisible] = useState(false);
  const isPassword = type === "password";
  const invalid = !!error || undefined;

  const control =
    leftIcon || rightIcon || isPassword ? (
      <InputGroup size={size}>
        <InputGroupInput
          className={cn(size === "lg" && "px-3 md:text-base", className)}
          id={inputId}
          type={isPassword && visible ? "text" : type}
          aria-invalid={invalid}
          {...props}
        />
        {leftIcon && <InputGroupAddon>{leftIcon}</InputGroupAddon>}
        {isPassword ? (
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              size="icon-xs"
              tabIndex={-1}
              aria-label={visible ? "Hide password" : "Show password"}
              onClick={() => setVisible((v) => !v)}
            >
              {visible ? <EyeOff /> : <Eye />}
            </InputGroupButton>
          </InputGroupAddon>
        ) : (
          rightIcon && (
            <InputGroupAddon align="inline-end">{rightIcon}</InputGroupAddon>
          )
        )}
      </InputGroup>
    ) : (
      <BaseInput
        size={size}
        className={className}
        id={inputId}
        type={type}
        aria-invalid={invalid}
        {...props}
      />
    );

  return (
    <FormItem
      label={label}
      hint={hint}
      error={error}
      required={props.required}
      htmlFor={inputId}
      className={wrapperClassName}
    >
      {control}
    </FormItem>
  );
}
