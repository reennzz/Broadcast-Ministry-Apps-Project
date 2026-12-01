export const inputClass =
  "w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-foreground outline-none ring-black/15 focus:border-black focus:ring-2 disabled:bg-neutral-100";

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
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "ghost" | "danger";
}) {
  const styles = {
    primary: "bg-black text-white hover:bg-neutral-800",
    ghost: "border border-line bg-white text-black hover:bg-neutral-100",
    danger:
      "border border-neutral-400 bg-white text-black hover:bg-black hover:text-white",
  }[variant];

  return (
    <button
      {...props}
      className={`rounded-lg px-3 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${styles} ${className}`}
    >
      {children}
    </button>
  );
}

export function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p
      role="alert"
      className="rounded-lg border border-black bg-neutral-100 px-3 py-2 text-sm text-black"
    >
      {children}
    </p>
  );
}

export function MonthField({
  year,
  month,
  onChange,
}: {
  year: number;
  month: number;
  onChange: (year: number, month: number) => void;
}) {
  const value = `${year}-${String(month).padStart(2, "0")}`;
  return (
    <input
      type="month"
      className={`${inputClass} max-w-48`}
      value={value}
      aria-label="Pilih bulan"
      onChange={(event) => {
        const [nextYear, nextMonth] = event.target.value.split("-").map(Number);
        if (nextYear && nextMonth) onChange(nextYear, nextMonth);
      }}
    />
  );
}
