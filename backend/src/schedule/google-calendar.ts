import { BadGatewayException } from '@nestjs/common';

export const DEFAULT_FEAST_CALENDAR_ID =
  'c_3a0c3f362670ca39427573ce7dc0aefc1ccee364a8e8a391052b0befc61a3b1d@group.calendar.google.com';

const DAY_MS = 24 * 60 * 60 * 1000;
const JAKARTA_OFFSET_MS = 7 * 60 * 60 * 1000;
const WEEKDAYS: Record<string, number> = {
  SU: 0,
  MO: 1,
  TU: 2,
  WE: 3,
  TH: 4,
  FR: 5,
  SA: 6,
};

type RawEvent = {
  uid: string;
  summary: string;
  dtstart: string;
  rrule?: string;
  recurrenceId?: string;
  exdates: string[];
  status?: string;
};

function parseIcsDateToIso(raw: string): string | null {
  const value = raw.trim();
  const dateOnly = /^(\d{4})(\d{2})(\d{2})$/.exec(value);
  if (dateOnly) {
    return `${dateOnly[1]}-${dateOnly[2]}-${dateOnly[3]}`;
  }

  const utcMatch = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/.exec(
    value,
  );
  if (!utcMatch) return null;

  const year = Number(utcMatch[1]);
  const month = Number(utcMatch[2]);
  const day = Number(utcMatch[3]);
  const hour = Number(utcMatch[4]);
  const minute = Number(utcMatch[5]);
  const second = Number(utcMatch[6]);
  const isUtc = utcMatch[7] === 'Z';

  if (isUtc) {
    const jakartaDate = new Date(
      Date.UTC(year, month - 1, day, hour, minute, second) + JAKARTA_OFFSET_MS,
    );
    return jakartaDate.toISOString().slice(0, 10);
  }
  return `${utcMatch[1]}-${utcMatch[2]}-${utcMatch[3]}`;
}

function isoToUtcMs(iso: string): number {
  const [year, month, day] = iso.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

function utcMsToIso(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function isFeastServiceSummary(summary: string): boolean {
  const text = summary.replace(/\\,/g, ',').replace(/\s+/g, ' ').trim();
  if (!/feast/i.test(text)) return false;
  if (
    /\b(no\s+feast|raker|retreat|family\s+day|donor\s+darah|gathering)\b/i.test(
      text,
    )
  ) {
    return false;
  }
  return true;
}

function parseRawEvents(icsText: string): RawEvent[] {
  const unfolded = icsText.replace(/\r?\n[ \t]/g, '');
  const blocks = unfolded.split(/BEGIN:VEVENT\r?\n/);
  const events: RawEvent[] = [];

  for (let i = 1; i < blocks.length; i += 1) {
    const body = blocks[i].split(/END:VEVENT/)[0];
    const lines = body.split(/\r?\n/).filter(Boolean);
    const props = new Map<string, string>();
    const exdates: string[] = [];

    for (const line of lines) {
      const sep = line.indexOf(':');
      if (sep < 0) continue;
      const key = line.slice(0, sep).split(';')[0].toUpperCase();
      const value = line.slice(sep + 1).trim();
      if (key === 'EXDATE') {
        for (const part of value.split(',')) {
          const iso = parseIcsDateToIso(part);
          if (iso) exdates.push(iso);
        }
      } else {
        props.set(key, value);
      }
    }

    const uid = props.get('UID') ?? '';
    const dtstartRaw = props.get('DTSTART');
    const dtstart = dtstartRaw ? parseIcsDateToIso(dtstartRaw) : null;
    if (!uid || !dtstart) continue;

    const recRaw = props.get('RECURRENCE-ID');
    const recurrenceId = recRaw ? (parseIcsDateToIso(recRaw) ?? undefined) : undefined;

    events.push({
      uid,
      summary: props.get('SUMMARY') ?? '',
      dtstart,
      rrule: props.get('RRULE'),
      recurrenceId,
      exdates,
      status: props.get('STATUS'),
    });
  }

  return events;
}

function expandWeeklyRrule(
  event: RawEvent,
  rangeFrom: string,
  rangeTo: string,
): string[] {
  if (!event.rrule) return [];
  const parts = new Map<string, string>();
  for (const segment of event.rrule.split(';')) {
    const [k, v] = segment.split('=');
    if (k && v) parts.set(k.toUpperCase(), v.toUpperCase());
  }
  if (parts.get('FREQ') !== 'WEEKLY') return [];

  const interval = Math.max(1, Number(parts.get('INTERVAL') ?? '1') || 1);
  const countLimit = parts.has('COUNT')
    ? Math.max(0, Number(parts.get('COUNT')) || 0)
    : Infinity;
  const untilIso = parts.has('UNTIL')
    ? parseIcsDateToIso(parts.get('UNTIL') ?? '')
    : null;
  const effectiveTo = untilIso && untilIso < rangeTo ? untilIso : rangeTo;

  const byDays = (parts.get('BYDAY') ?? '')
    .split(',')
    .map((day) => WEEKDAYS[day])
    .filter((day) => day !== undefined);

  const startMs = isoToUtcMs(event.dtstart);
  const toMs = isoToUtcMs(effectiveTo);
  if (startMs > toMs) return [];

  const targetDays =
    byDays.length > 0 ? byDays : [new Date(startMs).getUTCDay()];
  const startSundayMs = startMs - new Date(startMs).getUTCDay() * DAY_MS;

  const occurrences: string[] = [];
  let emitted = 0;

  for (
    let weekMs = startSundayMs;
    weekMs <= toMs && emitted < countLimit;
    weekMs += interval * 7 * DAY_MS
  ) {
    for (const weekday of [...targetDays].sort((a, b) => a - b)) {
      const occMs = weekMs + weekday * DAY_MS;
      if (occMs < startMs) continue;
      if (occMs > toMs || emitted >= countLimit) break;
      emitted += 1;
      const iso = utcMsToIso(occMs);
      if (iso >= rangeFrom && iso <= rangeTo) {
        occurrences.push(iso);
      }
    }
  }

  return occurrences;
}

/**
 * Extracts all sorted ISO dates (`YYYY-MM-DD`) in `[from, to]` that have a
 * Feast service according to the Google Calendar ICS feed.
 */
export function parseFeastDatesFromIcs(
  icsText: string,
  from: string,
  to: string,
): string[] {
  const events = parseRawEvents(icsText);
  const overridesByUid = new Map<string, Map<string, RawEvent>>();

  for (const event of events) {
    if (!event.recurrenceId) continue;
    let map = overridesByUid.get(event.uid);
    if (!map) {
      map = new Map<string, RawEvent>();
      overridesByUid.set(event.uid, map);
    }
    map.set(event.recurrenceId, event);
  }

  const dates = new Set<string>();

  for (const event of events) {
    if (event.recurrenceId) {
      if (
        event.status !== 'CANCELLED' &&
        event.dtstart >= from &&
        event.dtstart <= to &&
        isFeastServiceSummary(event.summary)
      ) {
        dates.add(event.dtstart);
      }
      continue;
    }

    if (event.rrule) {
      if (!isFeastServiceSummary(event.summary)) continue;
      const exdates = new Set(event.exdates);
      const overrides = overridesByUid.get(event.uid);
      for (const occ of expandWeeklyRrule(event, from, to)) {
        if (exdates.has(occ)) continue;
        if (overrides?.has(occ)) continue;
        dates.add(occ);
      }
      continue;
    }

    if (
      event.status !== 'CANCELLED' &&
      event.dtstart >= from &&
      event.dtstart <= to &&
      isFeastServiceSummary(event.summary)
    ) {
      dates.add(event.dtstart);
    }
  }

  return [...dates].sort((a, b) => a.localeCompare(b));
}

export async function fetchFeastDatesFromCalendar(
  from: string,
  to: string,
  calendarId = process.env.FEAST_CALENDAR_ID ?? DEFAULT_FEAST_CALENDAR_ID,
): Promise<string[]> {
  const url = `https://calendar.google.com/calendar/ical/${encodeURIComponent(calendarId)}/public/basic.ics`;
  let response: Response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(15000) });
  } catch (error) {
    throw new BadGatewayException(
      `Gagal menghubungi Google Calendar: ${error instanceof Error ? error.message : 'jaringan bermasalah'}`,
    );
  }
  if (!response.ok) {
    throw new BadGatewayException(
      `Google Calendar mengembalikan status ${response.status}`,
    );
  }
  const icsText = await response.text();
  return parseFeastDatesFromIcs(icsText, from, to);
}
