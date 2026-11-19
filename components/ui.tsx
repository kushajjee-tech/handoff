import { forwardRef } from "react";

type Variant = "primary" | "secondary" | "ghost";

const base =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium transition-colors duration-150 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

const variants: Record<Variant, string> = {
  primary: "bg-accent text-white hover:bg-accent-dark disabled:bg-gray-200 disabled:text-gray-400",
  secondary:
    "border border-accent/30 bg-accent-soft text-accent hover:border-accent/60 hover:bg-[#e3faf5]",
  ghost: "text-muted hover:text-ink hover:bg-soft",
};

const sizes = { md: "h-10 px-4 text-[0.9375rem]", lg: "h-12 px-6 text-base" };

export const Button = forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: keyof typeof sizes }
>(function Button({ variant = "primary", size = "md", className = "", ...props }, ref) {
  return <button ref={ref} className={`${base} ${variants[variant]} ${sizes[size]} ${className}`} {...props} />;
});
