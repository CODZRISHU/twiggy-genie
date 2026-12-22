import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "../lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/70 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 cursor-pointer active:scale-[0.97]",
  {
    variants: {
      variant: {
        default:
          "bg-gradient-to-b from-orange-500 to-orange-600 text-white shadow-[0_6px_18px_-6px_rgba(234,88,12,0.65)] hover:from-orange-500 hover:to-orange-700 hover:shadow-[0_10px_24px_-8px_rgba(234,88,12,0.72)]",
        secondary: "bg-stone-100 text-stone-900 hover:bg-stone-200/90",
        outline:
          "border border-stone-200/90 bg-white/90 text-stone-800 shadow-[0_1px_2px_rgba(24,20,17,0.04)] hover:bg-white hover:border-stone-300 hover:shadow-sm",
        ghost: "text-stone-700 hover:bg-stone-200/55 hover:text-stone-950",
        destructive:
          "bg-gradient-to-b from-rose-500 to-red-600 text-white shadow-[0_6px_18px_-6px_rgba(225,29,72,0.55)] hover:from-rose-600 hover:to-red-700",
        success:
          "bg-gradient-to-b from-emerald-500 to-emerald-600 text-white shadow-[0_6px_18px_-6px_rgba(5,150,105,0.55)] hover:from-emerald-600 hover:to-emerald-700",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 rounded-lg px-3 text-xs",
        lg: "h-12 rounded-2xl px-6 text-[15px]",
        icon: "h-9 w-9 rounded-xl",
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
    VariantProps<typeof buttonVariants> {
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, loading, children, disabled, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={disabled || loading}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  )
);
Button.displayName = "Button";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-tight transition-colors",
  {
    variants: {
      variant: {
        default: "bg-stone-100/90 text-stone-700 ring-1 ring-inset ring-stone-200/70",
        brand: "bg-orange-50 text-orange-700 ring-1 ring-inset ring-orange-200/80",
        veg: "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200/80",
        jain: "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200/90",
        egg: "bg-yellow-50 text-yellow-800 ring-1 ring-inset ring-yellow-200/90",
        nonveg: "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200/80",
        danger: "bg-red-50 text-red-700 ring-1 ring-inset ring-red-200/80",
        dark: "bg-stone-900 text-white",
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

export function Card({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-stone-200/80 bg-white/95 shadow-[0_2px_12px_-4px_rgba(24,20,17,0.06)] transition-all duration-200",
        className
      )}
      {...props}
    />
  );
}

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type, ...props }, ref) => (
  <input
    ref={ref}
    type={type}
    className={cn(
      "flex h-10 w-full rounded-xl border border-stone-200/90 bg-white px-3.5 py-2 text-sm text-stone-900 placeholder:text-stone-400 shadow-[inset_0_1px_2px_rgba(24,20,17,0.03)] transition-all focus:border-orange-500 focus:outline-none focus:ring-4 focus:ring-orange-500/10 disabled:cursor-not-allowed disabled:opacity-50",
      className
    )}
    {...props}
  />
));
Input.displayName = "Input";

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn("h-5 w-5 animate-spin text-orange-600", className)} />;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-stone-300/90 bg-white/75 px-6 py-14 text-center backdrop-blur-sm">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-50 to-amber-100 text-orange-600 ring-1 ring-orange-200/70">
        {icon}
      </div>
      <h3 className="text-lg font-bold text-stone-900">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm text-stone-500">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
