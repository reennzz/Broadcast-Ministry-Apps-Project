import { isFeastServiceSummary, parseFeastDatesFromIcs } from './google-calendar';

describe('google-calendar ICS parser', () => {
  it('identifies Feast services and excludes non-Feast events', () => {
    expect(isFeastServiceSummary('FEAST JAKARTA')).toBe(true);
    expect(isFeastServiceSummary('FEAST JAKARTA (HUT LOJF)')).toBe(true);
    expect(isFeastServiceSummary('(tbc) FEAST JAKARTA')).toBe(true);
    expect(isFeastServiceSummary('tbc : PWC & Grand FEAST JAKARTA')).toBe(true);
    expect(isFeastServiceSummary('NO FEAST JAKARTA: Xmas Break')).toBe(false);
    expect(isFeastServiceSummary('No FEAST JAKARTA: New Year Break')).toBe(false);
    expect(isFeastServiceSummary('FAMILY DAY')).toBe(true);
    expect(isFeastServiceSummary('RaKer Feast Jakarta')).toBe(false);
    expect(isFeastServiceSummary('LEADERS RETREAT FEAST JAKARTA')).toBe(false);
  });

  it('expands weekly series and applies EXDATE and RECURRENCE-ID overrides', () => {
    const ics = [
      'BEGIN:VCALENDAR',
      'BEGIN:VEVENT',
      'UID:feast-series@google.com',
      'DTSTART;VALUE=DATE:20250118',
      'RRULE:FREQ=WEEKLY;BYDAY=SA',
      'EXDATE;VALUE=DATE:20261212',
      'SUMMARY:FEAST JAKARTA',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:feast-series@google.com',
      'RECURRENCE-ID;VALUE=DATE:20261226',
      'DTSTART;VALUE=DATE:20261226',
      'SUMMARY:NO FEAST JAKARTA: Xmas Break',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:feast-series@google.com',
      'RECURRENCE-ID;VALUE=DATE:20270102',
      'DTSTART;VALUE=DATE:20270102',
      'SUMMARY:No FEAST JAKARTA: New Year Break',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:feast-series@google.com',
      'RECURRENCE-ID;VALUE=DATE:20270109',
      'DTSTART;VALUE=DATE:20270109',
      'SUMMARY:FAMILY DAY',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:standalone@google.com',
      'DTSTART;VALUE=DATE:20270116',
      'SUMMARY:FEAST JAKARTA',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    const dates = parseFeastDatesFromIcs(ics, '2026-12-01', '2027-01-20');
    expect(dates).toEqual(['2026-12-05', '2026-12-19', '2027-01-16']);
  });
});
