"use client";

import { CheckCircle2, AlertCircle, Info } from "lucide-react";

type BadgeVariant = "normal" | "elevated" | "info";

interface StatusBadgeProps {
  variant: BadgeVariant;
  label: string;
  compact?: boolean;
}

const STYLES: Record<
  BadgeVariant,
  { wrapper: string; icon: typeof CheckCircle2 }
> = {
  normal: {
    wrapper:
      "border-[#cbe2d7] bg-[#eff6f3] text-[#1f5347]",
    icon: CheckCircle2,
  },
  elevated: {
    wrapper:
      "border-[#efd3a3] bg-[#fdf6ea] text-[#935616]",
    icon: AlertCircle,
  },
  info: {
    wrapper:
      "border-[#c8e2e6] bg-[#eef7f8] text-[#185963]",
    icon: Info,
  },
};

export function StatusBadge({
  variant,
  label,
  compact = false,
}: StatusBadgeProps) {
  const { wrapper, icon: Icon } = STYLES[variant];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-medium ${wrapper} ${
        compact ? "px-2.5 py-0.5 text-xs" : "px-3 py-1 text-xs sm:text-sm"
      }`}
    >
      <Icon className={compact ? "h-3.5 w-3.5" : "h-4 w-4"} />
      <span>{label}</span>
    </span>
  );
}
