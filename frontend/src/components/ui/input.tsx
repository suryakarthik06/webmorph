import * as React from "react";
import { cn } from "@/utils/cn";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type = "text", ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-10 w-full rounded-xl border border-[var(--wm-glass-border)] bg-[var(--wm-glass-base)] px-3.5 py-1.5 text-sm shadow-sm backdrop-blur-lg transition-all placeholder:text-muted-foreground/75 focus-visible:border-[#E082FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B829FF]/50 disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";
