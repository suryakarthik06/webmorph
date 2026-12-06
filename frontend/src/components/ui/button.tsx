import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/utils/cn";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold transition-all duration-200 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B829FF] disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "wm-neon-btn",
        destructive:
          "bg-rose-500/90 text-white border border-rose-300/50 shadow-[0_0_20px_-4px_rgba(244,63,94,0.65)] hover:bg-rose-500",
        outline: "wm-silver-btn text-foreground",
        secondary: "wm-glossy-pill text-secondary-foreground",
        ghost: "hover:bg-[#A31AFF]/15 hover:text-foreground",
        link: "text-[#6A0DAD] underline-offset-4 hover:underline dark:text-[#E082FF]",
      },
      size: {
        default: "h-10 px-5 py-2",
        sm: "h-8 px-3.5 text-xs",
        lg: "h-11 px-7 text-sm",
        icon: "h-8 w-8",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = "button", ...props }, ref) => {
    return (
      <button
        type={type}
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
