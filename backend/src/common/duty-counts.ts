export type DatedDuty = { memberId: string; date: string };

export function dutyCountsForMembers(
  memberIds: string[],
  rows: DatedDuty[],
  monthKey: string,
) {
  const dates = new Map<string, Set<string>>();
  for (const row of rows) {
    const current = dates.get(row.memberId);
    if (current) {
      current.add(row.date);
    } else {
      dates.set(row.memberId, new Set([row.date]));
    }
  }

  const counts = new Map<
    string,
    { monthCount: number; yearCount: number; monthDates: string[] }
  >();
  for (const id of memberIds) {
    const memberDates = dates.get(id) ?? new Set<string>();
    const monthDates: string[] = [];
    for (const date of memberDates) {
      if (date.startsWith(monthKey)) monthDates.push(date);
    }
    monthDates.sort();
    counts.set(id, {
      monthCount: monthDates.length,
      yearCount: memberDates.size,
      monthDates,
    });
  }
  return counts;
}
