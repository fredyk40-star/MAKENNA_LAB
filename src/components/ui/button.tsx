import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "ripple-button inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold transition-all disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-background [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-linear-to-r from-emerald-500 to-indigo-600 text-foreground shadow-lg shadow-emerald-500/30 hover:from-emerald-600 hover:to-indigo-700 focus-visible:ring-emerald-400",
        destructive:
          "bg-red-600 text-foreground hover:bg-red-700 focus-visible:ring-red-500",
        outline:
          "border border-foreground/20 bg-foreground/5 text-foreground hover:bg-foreground/10 focus-visible:ring-emerald-400",
        secondary: "bg-foreground/10 text-foreground hover:bg-foreground/15 focus-visible:ring-emerald-400",
        ghost: "hover:bg-foreground/10 text-foreground focus-visible:ring-emerald-400",
      },
      size: {
        default: "h-11 rounded-full px-6 py-2",
        sm: "h-9 rounded-full px-4",
        lg: "h-12 rounded-full px-8",
        icon: "size-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot : "button";

  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { buttonVariants };
export { Button };
