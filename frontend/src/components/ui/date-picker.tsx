"use client";

import * as React from "react";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function parseIsoDate(value: string): Date | null {
  if (!value) return null;
  const parts = value.split("-").map(Number);
  if (parts.length !== 3) return null;
  const [year, month, day] = parts;
  if (!year || !month || !day) return null;
  const date = new Date(year, month - 1, day);
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatTriggerDate(iso: string): string {
  const date = parseIsoDate(iso);
  if (!date) return "";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function buildCalendarDays(viewYear: number, viewMonth: number) {
  const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
  const startOffset = firstDayOfMonth.getDay();
  const startDate = new Date(viewYear, viewMonth, 1 - startOffset);

  const cells: Array<{ date: Date; outside: boolean }> = [];
  for (let i = 0; i < 42; i += 1) {
    const cellDate = new Date(
      startDate.getFullYear(),
      startDate.getMonth(),
      startDate.getDate() + i,
    );
    cells.push({
      date: cellDate,
      outside: cellDate.getMonth() !== viewMonth,
    });
  }
  return cells;
}

export function DatePicker({
  value,
  onChange,
  placeholder = "Pilih tanggal",
  ariaLabel = "Pilih tanggal",
  disabled = false,
  className,
  align = "start",
}: {
  value: string;
  onChange: (nextValue: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  className?: string;
  align?: "start" | "end";
}) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [open, setOpen] = React.useState(false);

  const selectedDate = React.useMemo(() => parseIsoDate(value), [value]);
  const today = React.useMemo(() => new Date(), []);

  const [viewYear, setViewYear] = React.useState(
    () => selectedDate?.getFullYear() ?? today.getFullYear(),
  );
  const [viewMonth, setViewMonth] = React.useState(
    () => selectedDate?.getMonth() ?? today.getMonth(),
  );

  React.useEffect(() => {
    if (!open) return;

    const target = selectedDate ?? today;
    setViewYear(target.getFullYear());
    setViewMonth(target.getMonth());
  }, [open, selectedDate, today]);

  React.useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const monthLabel = React.useMemo(
    () =>
      new Intl.DateTimeFormat("en-US", {
        month: "long",
        year: "numeric",
      }).format(new Date(viewYear, viewMonth, 1)),
    [viewYear, viewMonth],
  );

  const calendarDays = React.useMemo(
    () => buildCalendarDays(viewYear, viewMonth),
    [viewYear, viewMonth],
  );

  function goPrevMonth() {
    if (viewMonth === 0) {
      setViewYear((prev) => prev - 1);
      setViewMonth(11);
    } else {
      setViewMonth((prev) => prev - 1);
    }
  }

  function goNextMonth() {
    if (viewMonth === 11) {
      setViewYear((prev) => prev + 1);
      setViewMonth(0);
    } else {
      setViewMonth((prev) => prev + 1);
    }
  }

  function handleSelect(date: Date) {
    onChange(toIsoDate(date));
    setOpen(false);
  }

  return (
    <div ref={containerRef} className={cn("relative inline-block", className)}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          "inline-flex h-9 min-w-[190px] cursor-pointer items-center justify-between gap-3 rounded-lg border border-neutral-200 bg-neutral-50/70 px-3 text-left text-sm font-normal outline-none transition hover:bg-neutral-100 focus-visible:border-neutral-400 focus-visible:ring-2 focus-visible:ring-black/15 disabled:cursor-not-allowed disabled:opacity-50",
          selectedDate ? "text-neutral-900" : "text-neutral-500",
        )}
      >
        <span className="truncate">
          {selectedDate ? formatTriggerDate(value) : placeholder}
        </span>
        <ChevronDown
          className="size-4 shrink-0 text-neutral-500"
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Kalender pilih tanggal"
          className={cn(
            "absolute top-full z-50 mt-2 w-[268px] rounded-xl border border-neutral-200 bg-white p-3 shadow-lg",
            align === "end" ? "right-0" : "left-0",
          )}
        >
          <div className="mb-3 flex items-center justify-between gap-1">
            <button
              type="button"
              aria-label="Bulan sebelumnya"
              onClick={goPrevMonth}
              className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/20"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
            </button>
            <span className="text-sm font-medium text-neutral-900">
              {monthLabel}
            </span>
            <button
              type="button"
              aria-label="Bulan berikutnya"
              onClick={goNextMonth}
              className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/20"
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mb-1 grid grid-cols-7">
            {WEEKDAYS.map((weekday) => (
              <div
                key={weekday}
                className="flex h-8 items-center justify-center text-xs font-normal text-neutral-500"
              >
                {weekday}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-y-0.5">
            {calendarDays.map(({ date, outside }) => {
              const iso = toIsoDate(date);
              const isSelected = selectedDate
                ? isSameDay(date, selectedDate)
                : false;
              const isToday = isSameDay(date, today);

              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => handleSelect(date)}
                  aria-label={formatTriggerDate(iso)}
                  aria-pressed={isSelected}
                  className={cn(
                    "mx-auto flex size-8 cursor-pointer items-center justify-center rounded-md text-sm font-normal transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/20",
                    isSelected
                      ? "bg-neutral-900 text-white hover:bg-neutral-800"
                      : isToday
                        ? "bg-neutral-100 text-neutral-900 hover:bg-neutral-200"
                        : outside
                          ? "text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
                          : "text-neutral-900 hover:bg-neutral-100",
                  )}
                >
                  {date.getDate()}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
