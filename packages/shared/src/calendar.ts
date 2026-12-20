import { START_YEAR } from './balance.ts';

const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export interface GameDate {
  year: number;
  month: number; // 0-11
  day: number; // 1-based day of month
  dayOfYear: number; // 0-364
}

/** Game day 0 is 1 January 1180. Years have 365 days. */
export function toDate(gameDay: number): GameDate {
  const year = START_YEAR + Math.floor(gameDay / 365);
  let d = gameDay % 365;
  const dayOfYear = d;
  let month = 0;
  while (d >= MONTH_DAYS[month]) {
    d -= MONTH_DAYS[month];
    month++;
  }
  return { year, month, day: d + 1, dayOfYear };
}

export function formatDate(gameDay: number): string {
  const d = toDate(gameDay);
  return `${d.day} ${MONTH_NAMES[d.month]} ${d.year}`;
}

export function daysInMonth(month: number): number {
  return MONTH_DAYS[month];
}

/** True on the last day of each game week (every 7th day). */
export const isWeekEnd = (gameDay: number) => gameDay % 7 === 6;
