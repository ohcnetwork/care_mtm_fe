import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

import {
  Button as CareButton,
  type ButtonSize,
  type ButtonVariant as CareVariant,
  buttonVariants,
} from "./care/button";

/** This app's names for Care FE's button variants and sizes. */
const VARIANTS = {
  primary: "primary",
  outline: "outline",
  secondary: "secondary",
  tertiary: "tertiary",
  ghost: "ghost",
  danger: "destructive",
} as const satisfies Record<string, CareVariant>;

const SIZES = {
  md: "default",
  sm: "sm",
  icon: "icon",
} as const satisfies Record<string, ButtonSize>;

export type ButtonVariant = keyof typeof VARIANTS;

/** Care FE's button classes, for links that look like buttons. */
export const buttonClass = (
  variant: ButtonVariant = "primary",
  size: keyof typeof SIZES = "md",
  className?: string,
) =>
  // Merged as Care FE's Button merges them, so a variant's colours replace
  // the base ones (an outline button's border, for one).
  cn(
    buttonVariants({
      variant: VARIANTS[variant],
      size: SIZES[size],
      className,
    }),
  );

export function Button({
  variant = "primary",
  size = "md",
  type = "button",
  ...props
}: Omit<ComponentProps<typeof CareButton>, "variant" | "size"> & {
  variant?: ButtonVariant;
  size?: keyof typeof SIZES;
}) {
  return (
    <CareButton
      type={type}
      variant={VARIANTS[variant]}
      size={SIZES[size]}
      {...props}
    />
  );
}
