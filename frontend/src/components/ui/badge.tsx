import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/utils/cn";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors backdrop-blur-md",
  {
    variants: {
      variant: {
        default:
          "border-[#E082FF]/45 bg-[#A31AFF]/20 text-[#6A0DAD] dark:text-[#FCEEFF]",
        secondary:
          "border-[#DCE0E3]/30 bg-[#8A2BE2]/20 text-[#6A0DAD] dark:text-[#F3D9FF]",
        critical:
          "border-rose-400/50 bg-rose-500/20 text-rose-700 dark:text-rose-200",
        warning:
          "border-amber-400/50 bg-amber-500/20 text-amber-800 dark:text-amber-200",
        positive:
          "border-emerald-400/50 bg-emerald-500/20 text-emerald-800 dark:text-emerald-200",
        outline:
          "border-[var(--wm-glass-border)] bg-[var(--wm-glass-base)] text-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
