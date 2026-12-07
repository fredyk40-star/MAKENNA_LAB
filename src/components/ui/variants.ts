import { cva, type VariantProps } from "class-variance-authority";

/**
 * Shared component variants (Phase 3). Use with `cn(...)` to keep styling consistent.
 * Keep variants aligned with existing portal visuals to avoid regressions.
 */

export const portalCardVariants = cva(
  "group flex flex-col rounded-2xl transition-all duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background",
  {
    variants: {
      variant: {
        default: "bg-card border border-card-border shadow-sm",
        elevated: "bg-card border border-card-border shadow-xl shadow-black/15",
        outlined: "bg-transparent border-2 border-primary/30",
        ghost: "bg-transparent border border-transparent hover:bg-primary/5",
        glass: "bg-white/5 border border-white/10 backdrop-blur-sm",
      },
      padding: {
        none: "",
        sm: "p-3",
        md: "p-5",
        lg: "p-6",
      },
      interactive: {
        true: "hover:-translate-y-0.5 hover:shadow-lg hover:shadow-primary/15 active:scale-[0.99] active:translate-y-0",
        false: "",
      },
    },
    defaultVariants: {
      variant: "default",
      padding: "md",
      interactive: true,
    },
  },
);

export type PortalCardVariantProps = VariantProps<typeof portalCardVariants>;

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 font-semibold rounded-xl transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background",
  {
    variants: {
      intent: {
        primary:
          "bg-primary text-primary-foreground hover:brightness-110 active:scale-[0.99]",
        secondary:
          "bg-card border border-card-border text-foreground hover:bg-foreground/5",
        success: "bg-emerald-500 text-white hover:brightness-110",
        danger: "bg-rose-500 text-white hover:brightness-110",
        ghost: "bg-transparent text-foreground hover:bg-foreground/5",
      },
      size: {
        sm: "min-h-9 px-3 text-xs",
        md: "min-h-11 px-4 text-sm",
        lg: "min-h-12 px-6 text-base",
      },
      fullWidth: {
        true: "w-full",
        false: "",
      },
    },
    defaultVariants: {
      intent: "primary",
      size: "md",
      fullWidth: false,
    },
  },
);

export type ButtonVariantProps = VariantProps<typeof buttonVariants>;

export const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold",
  {
    variants: {
      tone: {
        neutral: "border-foreground/15 bg-foreground/5 text-foreground/70",
        success: "border-emerald-400/30 bg-emerald-500/10 text-emerald-100",
        warning: "border-amber-400/30 bg-amber-500/10 text-amber-100",
        danger: "border-rose-400/30 bg-rose-500/10 text-rose-100",
        info: "border-sky-400/30 bg-sky-500/10 text-sky-100",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);

export type BadgeVariantProps = VariantProps<typeof badgeVariants>;
