"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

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

function extractText(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractText).join(" ");
  return "";
}

function isInternalServerError(node: React.ReactNode): boolean {
  return /internal server error/i.test(extractText(node));
}

function deriveAlertTitle(
  variant: "error" | "success",
  message: string,
): string {
  if (variant === "error") return "Terjadi kesalahan";
  if (/sinkronisasi/i.test(message)) return "Sinkronisasi berhasil";
  if (/diperbarui|diubah|di ubah/i.test(message)) return "Berhasil diperbarui";
  if (/ditambahkan/i.test(message)) return "Berhasil ditambahkan";
  if (/dibuat/i.test(message)) return "Berhasil dibuat";
  if (/dihapus/i.test(message)) return "Berhasil dihapus";
  if (/disimpan/i.test(message)) return "Berhasil disimpan";
  if (/diunduh/i.test(message)) return "Berhasil diunduh";
  return "Berhasil";
}

export function Notice({
  children,
  title,
  variant = "error",
  onClose,
  autoHideMs = 6000,
}: {
  children: React.ReactNode;
  title?: string;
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

  const handleClose = () => {
    setDismissed(true);
    onClose?.();
  };

  const isServerError = isInternalServerError(children);
  const rawText = extractText(children).trim();

  const resolvedTitle = isServerError
    ? (title ?? "Internal Server Error")
    : (title ?? deriveAlertTitle(variant, rawText));

  const resolvedDescription =
    isServerError && /^internal server error\.?$/i.test(rawText)
      ? "Terjadi kesalahan pada server. Silakan coba beberapa saat lagi."
      : children;

  return (
    <div className="animate-toast-in fixed top-4 right-4 z-[60] w-[calc(100vw-2rem)] max-w-md">
      <Alert
        role={variant === "error" || isServerError ? "alert" : "status"}
        variant={isServerError ? "destructive" : "default"}
        className="pr-10 shadow-sm"
      >
        {variant === "error" || isServerError ? (
          <AlertCircle aria-hidden="true" />
        ) : (
          <CheckCircle2 aria-hidden="true" />
        )}
        <AlertTitle>{resolvedTitle}</AlertTitle>
        <AlertDescription>
          <p>{resolvedDescription}</p>
        </AlertDescription>
        <button
          type="button"
          aria-label="Tutup notifikasi"
          onClick={handleClose}
          className={`absolute top-2.5 right-2.5 inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md transition focus-visible:outline-none focus-visible:ring-2 ${
            isServerError
              ? "text-red-400 hover:bg-red-50 hover:text-red-700 focus-visible:ring-red-200"
              : "text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900 focus-visible:ring-black/20"
          }`}
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </Alert>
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
