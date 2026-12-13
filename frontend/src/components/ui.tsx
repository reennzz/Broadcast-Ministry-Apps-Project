"use client";

import { useEffect, useState } from "react";

export const inputClass =
  "h-9 w-full rounded-lg border border-line bg-white px-3 text-sm text-foreground outline-none ring-black/15 transition placeholder:text-neutral-400 focus:border-black focus:ring-2 disabled:bg-neutral-100";

export type ButtonVariant = "primary" | "ghost" | "danger";
export type ButtonSize = "md" | "sm";

export function buttonStyles({
  variant = "primary",
  size = "md",
  className = "",
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
} = {}) {
  const variantClass = {
    primary: "bg-black text-white hover:bg-neutral-800",
    ghost: "border border-line bg-white text-black hover:bg-neutral-100",
    danger:
      "border border-neutral-400 bg-white text-black hover:bg-black hover:text-white",
  }[variant];

  const sizeClass = {
    md: "h-9 px-3.5 text-sm",
    sm: "h-8 px-2.5 text-xs",
  }[size];

  return `inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg font-medium transition outline-none focus-visible:ring-2 focus-visible:ring-black/25 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50 ${sizeClass} ${variantClass} ${className}`;
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-ink">{label}</span>
      {children}
    </label>
  );
}

export function Button({
  children,
  variant = "primary",
  size = "md",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
}) {
  return (
    <button
      {...props}
      className={buttonStyles({ variant, size, className })}
    >
      {children}
    </button>
  );
}

export function FilterPill({
  active,
  children,
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  active: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      {...props}
      className={`inline-flex h-8 cursor-pointer items-center justify-center whitespace-nowrap rounded-full px-3 text-xs font-medium transition outline-none focus-visible:ring-2 focus-visible:ring-black/25 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50 ${
        active
          ? "bg-black text-white"
          : "border border-line bg-white text-muted hover:border-neutral-400 hover:text-black"
      } ${className}`}
    >
      {children}
    </button>
  );
}

export function SearchField({
  value,
  onChange,
  placeholder,
  ariaLabel,
  className = "",
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder: string;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <div className={`relative w-full sm:w-64 ${className}`}>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted"
      >
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={ariaLabel ?? placeholder}
        placeholder={placeholder}
        className={`${inputClass} pl-9`}
      />
    </div>
  );
}

export function Notice({
  children,
  variant = "error",
  onClose,
  autoHideMs = 6000,
}: {
  children: React.ReactNode;
  variant?: "error" | "success";
  onClose?: () => void;
  autoHideMs?: number;
}) {
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    setDismissed(false);
  }, [children]);

  useEffect(() => {
    if (dismissed || !autoHideMs) return;
    const timer = window.setTimeout(() => {
      setDismissed(true);
      onClose?.();
    }, autoHideMs);
    return () => window.clearTimeout(timer);
  }, [autoHideMs, children, dismissed, onClose]);

  if (dismissed) return null;

  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className="animate-toast-in fixed top-4 right-4 z-[60] flex w-[calc(100vw-2rem)] max-w-sm items-start gap-2.5 rounded-xl border border-black bg-white px-3.5 py-2.5 text-sm text-black shadow-lg"
    >
      {variant === "error" ? (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="mt-0.5 h-4 w-4 shrink-0 text-black"
        >
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      ) : (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="mt-0.5 h-4 w-4 shrink-0 text-black"
        >
          <circle cx="12" cy="12" r="10" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      )}
      <p className="min-w-0 flex-1 leading-snug">{children}</p>
      <button
        type="button"
        aria-label="Tutup notifikasi"
        onClick={() => {
          setDismissed(true);
          onClose?.();
        }}
        className="-mr-1 -mt-0.5 inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-neutral-500 transition hover:bg-neutral-100 hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/25"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="h-3.5 w-3.5"
        >
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </svg>
      </button>
    </div>
  );
}

export function MonthField({
  year,
  month,
  onChange,
  className = "",
}: {
  year: number;
  month: number;
  onChange: (year: number, month: number) => void;
  className?: string;
}) {
  const value = `${year}-${String(month).padStart(2, "0")}`;
  return (
    <input
      type="month"
      className={`${inputClass} w-auto min-w-40 ${className}`}
      value={value}
      aria-label="Pilih bulan"
      onChange={(event) => {
        const [nextYear, nextMonth] = event.target.value.split("-").map(Number);
        if (nextYear && nextMonth) onChange(nextYear, nextMonth);
      }}
    />
  );
}
