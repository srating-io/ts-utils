/*
 * Copyright 2026 Evan Smalley.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 */

/* eslint-disable one-var-declaration-per-line */
/* eslint-disable one-var */

import { IANATimeZone } from './Timezones.js';
import { Numbers } from './Numbers.js';

const MS_PER_DAY = 86_400_000;


export class Dates {
  // constructor() {
  // }

  /*
   * Robust Date Parsing
   * Handles:
   * - Date Objects / Numbers (Timestamps)
   * - ISO Strings (2025-01-01) -> Forces Local Midnight
   * - US Formats (01/05/2026)
   * - Mixed Time Formats (23:00 pm, 5:00pm, 14:30:00)
   */
  public static parse(
    str?: Date | string | number | undefined | null,
    utc = false,
  ): Date {
    // 1. Handle Null / Undefined -> Return Now
    if (!str) {
      return new Date();
    }

    // 2. Handle Existing Date Objects -> Return Copy
    if (str instanceof Date) {
      return new Date(str.getTime());
    }

    // 3. Handle Timestamps (Numbers)
    if (typeof str === 'number') {
      return new Date(str);
    }

    // 4. Handle Strings
    if (typeof str === 'string') {
      const input = str.trim();

      // CASE A: Strict ISO Date "YYYY-MM-DD"
      // Native JS parses this as UTC Midnight, which often shows as
      // previous day 7pm EST. We force "T00:00:00" to make it Local Midnight.
      if (/^\d{4}-\d{2}-\d{2}$/.test(input)) {
        return utc ? new Date(`${input}T00:00:00Z`) : new Date(`${input}T00:00:00`);
      }

      // CASE B: Manual Parsing for Complex Strings
      // This handles "2026-01-05 23:03:19 pm", "01/05/2026", etc.

      // Step 1: Extract Date Part (YYYY-MM-DD or MM/DD/YYYY)
      // Regex looks for: (Group 1: Year/Month) -or/ (Group 2: Month/Day) -or/ (Group 3: Day/Year)
      let year, month, day, timePart = '';

      // Match YYYY-MM-DD or YYYY/MM/DD
      const isoMatch = input.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(.*)$/);

      // Match MM/DD/YYYY or MM-DD-YYYY
      const usMatch = input.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(.*)$/);

      if (isoMatch) {
        year = parseInt(isoMatch[1], 10);
        month = parseInt(isoMatch[2], 10) - 1; // JS Months are 0-11
        day = parseInt(isoMatch[3], 10);
        timePart = isoMatch[4];
      } else if (usMatch) {
        year = parseInt(usMatch[3], 10);
        month = parseInt(usMatch[1], 10) - 1;
        day = parseInt(usMatch[2], 10);
        timePart = usMatch[4];
      } else {
        // Fallback: Let the browser try its best if our regex fails
        const d = new Date(input);
        return isNaN(d.getTime()) ? new Date() : d;
      }

      // Step 2: Extract Time Part
      let hours = 0;
      let minutes = 0;
      let seconds = 0;

      // Look for HH:MM(:SS) and optional AM/PM in the remaining string
      if (timePart && timePart.trim().length > 0) {
        // Matches: 23:03, 23:03:19, 5:00pm, 5:00 pm
        const timeMatch = timePart.match(/(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?\s*(am|pm|AM|PM)?/);

        if (timeMatch) {
          hours = parseInt(timeMatch[1], 10);
          minutes = parseInt(timeMatch[2], 10);
          seconds = timeMatch[3] ? parseInt(timeMatch[3], 10) : 0;
          const meridiem = timeMatch[4] ? timeMatch[4].toLowerCase() : null;

          // Step 3: Normalize Hours (12h to 24h)
          if (meridiem === 'pm' && hours < 12) {
            hours += 12;
          }
          if (meridiem === 'am' && hours === 12) {
            hours = 0;
          }
          // Note: If input is "23:00 pm", we ignore the 'pm' because 23 > 12.
        }
      }

      if (utc) {
        return new Date(Date.UTC(year, month, day, hours, minutes, seconds));
      }

      // Step 4: Construct Date in Local Time
      return new Date(year, month, day, hours, minutes, seconds);
    }

    return new Date();
  }

  public static getMonthsShort(): string[] {
    return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  }

  public static getMonths(): string[] {
    return ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  }

  public static getDaysShort(): string[] {
    return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  }

  public static getDays(): string[] {
    return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  }

  /**
   * Format a date using php syntax
   *
    | Token | Meaning                   | Example |
    | ----- | ------------------------- | ------- |
    | `Y`   | 4-digit year              | 2025    |
    | `y`   | 2-digit year              | 25      |
    | `m`   | 2-digit month             | 03      |
    | `n`   | month (no leading zero)   | 3       |
    | `d`   | day (2-digit)             | 09      |
    | `j`   | day (no leading zero)     | 9       |
    | `S`   | Ordinal suffix            | th      |
    | `H`   | 24-hour                   | 14      |
    | `G`   | 24-hour (no leading zero) | 14      |
    | `h`   | 12-hour                   | 02      |
    | `g`   | 12-hour (no leading zero) | 2       |
    | `i`   | minutes                   | 05      |
    | `s`   | seconds                   | 09      |
    | `A`   | AM/PM                     | PM      |
    | `a`   | am/pm                     | pm      |
    | `w`   | day of week (0–6)         | 1       |
    | `N`   | day of week (1–7)         | 2       |
    | `M`   | short month name          | Mar     |
    | `F`   | full month name           | March   |
    | `D`   | short weekday             | Mon     |
    | `l`   | full weekday              | Monday  |
    | `T`   | Timezone abbreviation     | EST     |
    | `e`   | Timezone identifier       | America/New_York |
   */
  public static format(dateInput: Date | string, format: string, utc = false): string {
    // `utc` has to reach the parser too: parsing "2025-01-01" as local midnight
    // and then reading UTC getters shifts the result by the local offset.
    const date = this.parse(dateInput, utc);
    const pad = (n: number) => String(n).padStart(2, '0');

    const monthsShort = this.getMonthsShort();
    const monthsLong = this.getMonths();
    const daysShort = this.getDaysShort();
    const daysLong = this.getDays();

    const Y = utc ? date.getUTCFullYear() : date.getFullYear();
    const y = String(Y).slice(-2);
    const month = utc ? date.getUTCMonth() : date.getMonth();
    const dateNum = utc ? date.getUTCDate() : date.getDate();
    const day = utc ? date.getUTCDay() : date.getDay();
    const hours = utc ? date.getUTCHours() : date.getHours();
    const minutes = utc ? date.getUTCMinutes() : date.getMinutes();
    const seconds = utc ? date.getUTCSeconds() : date.getSeconds();

    // Building an Intl.DateTimeFormat costs ~100x the rest of format(), so the timezone strings are
    // only looked up when the format actually asks for T or e, and at most once per call.
    let tzAbbr: string | undefined;
    let tzIdentifier: string | undefined;

    const getTzAbbr = (): string => {
      if (tzAbbr === undefined) {
        tzAbbr = utc
          ? 'UTC'
          : new Intl.DateTimeFormat('en-US', { timeZoneName: 'short' })
            .format(date)
            .split(', ')
            .pop() || '';
      }
      return tzAbbr;
    };

    const getTzIdentifier = (): string => {
      if (tzIdentifier === undefined) {
        tzIdentifier = utc
          ? 'UTC'
          : new Intl.DateTimeFormat('en-US', { timeZoneName: 'long' })
            .resolvedOptions().timeZone || '';
      }
      return tzIdentifier;
    };

    const tokens: Record<string, string> = {
      /// Year
      Y: String(Y),
      y,

      // Month
      m: pad(month + 1),
      n: String(month + 1),
      M: monthsShort[month],
      F: monthsLong[month],

      // Day
      d: pad(dateNum),
      j: String(dateNum),
      D: daysShort[day],
      l: daysLong[day],
      w: String(day), // 0 (Sun) - 6
      N: String(day === 0 ? 7 : day), // 1 (Mon) - 7 (Sun)
      S: Numbers.ordinalSuffix(dateNum),

      // Time
      H: pad(hours),
      G: String(hours),
      h: pad(((hours + 11) % 12) + 1),
      g: String(((hours + 11) % 12) + 1),
      i: pad(minutes),
      s: pad(seconds),

      // AM/PM
      A: hours < 12 ? 'AM' : 'PM',
      a: hours < 12 ? 'am' : 'pm',
    };

    // Replace tokens using regex
    return format.replace(/\\(.)|([a-zA-Z])/g, (_, esc, token) => {
      if (esc) {
        // literal escaped char like \H or \Y → return the raw letter
        return esc;
      }
      if (token === 'T') {
        return getTzAbbr();
      }
      if (token === 'e') {
        return getTzIdentifier();
      }
      return tokens[token] ?? token;
    });
  }

  public static add(date: Date | string, amount: number, unit: 'years' | 'months' | 'days' | 'hours' | 'minutes'): Date {
    const d = this.parse(date);

    if (unit === 'years') {
      const originalDay = d.getDate();
      d.setFullYear(d.getFullYear() + amount);
      // Handle Leap Year Rollover:
      // Feb 29, 2024 + 1 year -> Mar 1, 2025 (Standard JS behavior)
      // If strict "same day or last day of month" logic is desired (turning it into Feb 28):
      if (d.getDate() !== originalDay) {
        d.setDate(0); // Set to last day of previous month (Feb 28)
      }
    } else if (unit === 'months') {
      const originalDay = d.getDate();
      d.setMonth(d.getMonth() + amount);
      // Handle rollover: Jan 31 + 1 month -> Feb 28/29
      if (d.getDate() !== originalDay) {
        d.setDate(0); // Set to last day of previous month
      }
    } else if (unit === 'days') {
      // Use setDate to be DST safe (24h addition via ms is unsafe across DST)
      d.setDate(d.getDate() + amount);
    } else {
      const map: Record<'hours' | 'minutes', number> = {
        hours: amount * 60 * 60 * 1000,
        minutes: amount * 60 * 1000,
      };
      // Use getTime() for day/hour/minute units for simple millisecond addition
      d.setTime(d.getTime() + map[unit]);
    }

    return d;
  }

  public static subtract(
    date: Date | string,
    amount: number,
    unit: 'years' | 'months' | 'days' | 'hours' | 'minutes',
  ): Date {
    return this.add(date, -amount, unit);
  }

  public static fromNow(date: Date | string): string {
    const d = this.parse(date);
    const diff = Date.now() - d.getTime();
    const mins = Math.floor(diff / 60000);

    if (Math.abs(mins) < 1) {
      return 'just now';
    }

    // Handle future dates roughly
    if (mins < 0) {
      return 'in the future';
    }

    if (mins < 60) {
      return `${mins}m ago`;
    }

    const hours = Math.floor(mins / 60);

    if (hours < 24) {
      return `${hours}h ago`;
    }

    const days = Math.floor(hours / 24);

    return `${days}d ago`;
  }

  /**
   * Find the closest date in an array of dates
   */
  public static getClosestDate(dateToMatch: string | Date, datesArray: string[]): string | null {
    if (!datesArray.length) {
      return null;
    }

    const matchDate = this.parse(dateToMatch).getTime();

    let closestDate: string | null = null;
    let closestDist = Infinity;

    // eslint-disable-next-line no-restricted-syntax
    for (const dateStr of datesArray) {
      const currDate = this.parse(dateStr).getTime();
      const dist = Math.abs(currDate - matchDate);

      if (dist < closestDist) {
        closestDist = dist;
        closestDate = dateStr;
      } else if (dist === closestDist) {
        // Tie-breaker: Prefer the date that is in the future relative to the matchDate
        // Or if both are same direction, just keep the current one (or implementation defined)
        // Requirement: "Both 17th and 19th have same dist. It should pick 19th"
        if (currDate > matchDate) {
          closestDate = dateStr;
        }
      }
    }

    return closestDate;
  }

  public static getTodayEST(): string {
    return this.format(new Date().toLocaleString('en-US', { timeZone: 'America/New_York' }), 'Y-m-d');
  }

  public static getStartOfDay(date: Date | string): Date {
    const d = this.parse(date);
    d.setHours(0, 0, 0, 0);
    return d;
  }

  public static getStartOfMonth(date: Date | string): Date {
    const d = this.parse(date);
    d.setDate(1);
    d.setHours(0, 0, 0, 0);
    return d;
  }

  /**
   * The last representable instant of the day, 23:59:59.999 local.
   */
  public static getEndOfDay(date: Date | string): Date {
    const d = this.parse(date);
    d.setHours(23, 59, 59, 999);
    return d;
  }

  /**
   * The last representable instant of the month.
   */
  public static getEndOfMonth(date: Date | string): Date {
    const d = this.parse(date);
    // Day 0 of the following month is the last day of this one.
    d.setMonth(d.getMonth() + 1, 0);
    d.setHours(23, 59, 59, 999);
    return d;
  }

  /**
   * A calendar date as a whole number of days since 1970-01-01, for counting the
   * days between dates without a time zone or DST slipping one.
   *
   * Reads the leading `Y-m-d` of a string and ignores any time after it. A Date
   * counts as its UTC day. NaN when the string does not start with a date.
   *
   * @example
   * Dates.toDayNumber('2026-03-10') - Dates.toDayNumber('2026-03-07'); // 3
   */
  public static toDayNumber(date: Date | string): number {
    // A date-only ISO string is parsed as UTC, whatever the machine's zone.
    const ms = typeof date === 'string' ? Date.parse(date.slice(0, 10)) : date.getTime();

    return Math.floor(ms / MS_PER_DAY);
  }

  /**
   * The `Y-m-d` date for a day number. The inverse of `toDayNumber`.
   */
  public static fromDayNumber(day: number): string {
    return new Date(day * MS_PER_DAY).toISOString().slice(0, 10);
  }

  /**
   * How many days the date's month contains.
   */
  public static getDaysInMonth(date: Date | string): number {
    return this.getEndOfMonth(date).getDate();
  }

  public static getStartOfGrid(date: Date | string): Date {
    const d = this.getStartOfMonth(date);
    const dayOfWeek = d.getDay(); // 0 (Sunday) is the start in standard JS

    // Move back to the beginning of the week
    const result = this.parse(d);
    // Subtract days to get to the start of the week (Sunday)
    result.setDate(d.getDate() - dayOfWeek);
    return result;
  }

  /**
   * The Saturday closing the week that contains the end of the month.
   *
   * Pairs with `getStartOfGrid` to bound a full month view; feed both into
   * `eachDayOfInterval` to get the cells.
   */
  public static getEndOfGrid(date: Date | string): Date {
    const d = this.getEndOfMonth(date);
    const result = this.getStartOfDay(d);

    // 6 is Saturday, the last column of a Sunday-first grid.
    result.setDate(d.getDate() + (6 - d.getDay()));
    return result;
  }

  /**
   * Every day from `start` to `end` inclusive, as local midnights.
   *
   * Steps with setDate so it stays correct across DST boundaries. Returns an
   * empty array when `end` falls before `start`.
   *
   * @example
   * Dates.eachDayOfInterval(Dates.getStartOfGrid(d), Dates.getEndOfGrid(d));
   */
  public static eachDayOfInterval(start: Date | string, end: Date | string): Date[] {
    const last = this.getStartOfDay(end).getTime();
    const current = this.getStartOfDay(start);

    const days: Date[] = [];

    while (current.getTime() <= last) {
      days.push(new Date(current.getTime()));
      current.setDate(current.getDate() + 1);
    }

    return days;
  }

  /**
   * Whether a date falls between two others.
   *
   * Compares exact instants, not calendar days; pair with `getStartOfDay` and
   * `getEndOfDay` for a whole-day range. The bounds may be given in either
   * order.
   *
   * @param inclusive Whether a date landing exactly on a bound counts.
   */
  public static isBetween(
    date: Date | string,
    start: Date | string,
    end: Date | string,
    inclusive: boolean = true,
  ): boolean {
    const value = this.parse(date).getTime();
    const a = this.parse(start).getTime();
    const b = this.parse(end).getTime();

    const lower = Math.min(a, b);
    const upper = Math.max(a, b);

    return inclusive
      ? value >= lower && value <= upper
      : value > lower && value < upper;
  }

  public static isSameDay(date1: Date | string, date2: Date | string): boolean {
    if (!date1 || !date2) {
      return false;
    }
    const d1 = this.parse(date1);
    const d2 = this.parse(date2);

    return (
      d1.getFullYear() === d2.getFullYear() &&
      d1.getMonth() === d2.getMonth() &&
      d1.getDate() === d2.getDate()
    );
  }

  // Helper to check if one date is before another (ignoring time)
  public static isBeforeDay(date1: Date | string, date2: Date | string): boolean {
    if (!date1 || !date2) {
      return false;
    }
    return this.getStartOfDay(date1).getTime() < this.getStartOfDay(date2).getTime();
  }

  // Helper to check if one date is after another (ignoring time)
  public static isAfterDay(date1: Date | string, date2: Date | string): boolean {
    if (!date1 || !date2) {
      return false;
    }
    return this.getStartOfDay(date1).getTime() > this.getStartOfDay(date2).getTime();
  }

  /**
   * Determines if a given date is observing Daylight Saving Time (DST)
   * relative to the runtime's local timezone.
   */
  public static isDST(dateInput?: Date | string | number | null): boolean {
    const d = this.parse(dateInput);
    const year = d.getFullYear();

    // Get the timezone offset for January 1st and July 1st of the same year
    const janOffset = new Date(year, 0, 1).getTimezoneOffset();
    const julOffset = new Date(year, 6, 1).getTimezoneOffset();

    // The standard time offset is always the maximum of the two.
    // Example (New York): EST is 300 mins behind UTC, EDT is 240 mins. Max is 300.
    // Example (Sydney): AEST is -600 mins, AEDT is -660 mins. Max is -600.
    const standardTimezoneOffset = Math.max(janOffset, julOffset);

    // If the date's offset is less than the standard offset, it is in DST
    return d.getTimezoneOffset() < standardTimezoneOffset;
  }

  /**
   * Extracts the exact wall-clock date and time components for a specific timezone.
   * @param dateInput The date to evaluate (defaults to now)
   * @param timeZone The target IANA timezone (e.g., 'America/New_York')
   * @returns An object containing numeric date components (month is 1-12)
   */
  public static getPartsInZone(
    dateInput?: Date | string | number | null,
    timeZone: IANATimeZone = 'America/New_York',
  ): {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
    second: number;
    weekday: string;
  } {
    const d = this.parse(dateInput);

    const allTimeZones = Intl.supportedValuesOf('timeZone');

    if (!allTimeZones.includes(timeZone)) {
      throw new Error('Unsupported timeZone.');
    }

    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
      weekday: 'long', // Adds "Monday", "Tuesday", etc. to the output
      hourCycle: 'h23',
    });

    const parts = formatter.formatToParts(d);

    const getPart = (type: Intl.DateTimeFormatPartTypes) => parseInt(parts.find((p) => p.type === type)?.value || '0', 10);

    const weekday = parts.find((p) => p.type === 'weekday')?.value || '';

    return {
      year: getPart('year'),
      month: getPart('month'), // 1-12 format
      day: getPart('day'),
      hour: getPart('hour'), // 0-23 format
      minute: getPart('minute'),
      second: getPart('second'),
      weekday,
    };
  }

  /**
   * Calculates the difference between two dates (`date1 - date2`).
   *
   * @param date1 Primary date
   * @param date2 Comparison date (defaults to current time)
   * @param utc Whether to parse strings as UTC
   */
  public static diff(
    date1: Date | string | number,
    date2: Date | string | number = new Date(),
    utc = false,
  ): {
    milliseconds: number;
    seconds: number;
    minutes: number;
    hours: number;
    days: number;
    weeks: number;
    months: number;
    years: number;
    abs: {
      milliseconds: number;
      seconds: number;
      minutes: number;
      hours: number;
      days: number;
      weeks: number;
      months: number;
      years: number;
    }
  } {
    const d1 = this.parse(date1, utc);
    const d2 = this.parse(date2, utc);

    const ms = d1.getTime() - d2.getTime();

    // Calendar-based month and year differences
    const y1 = utc ? d1.getUTCFullYear() : d1.getFullYear();
    const y2 = utc ? d2.getUTCFullYear() : d2.getFullYear();
    const m1 = utc ? d1.getUTCMonth() : d1.getMonth();
    const m2 = utc ? d2.getUTCMonth() : d2.getMonth();

    const months = (y1 - y2) * 12 + (m1 - m2);
    const years = y1 - y2;

    const seconds = Math.trunc(ms / 1000);
    const minutes = Math.trunc(ms / (1000 * 60));
    const hours = Math.trunc(ms / (1000 * 60 * 60));
    const days = Math.trunc(ms / (1000 * 60 * 60 * 24));
    const weeks = Math.trunc(ms / (1000 * 60 * 60 * 24 * 7));

    return {
      milliseconds: ms,
      seconds,
      minutes,
      hours,
      days,
      weeks,
      months,
      years,
      // Helper containing absolute (positive) values
      abs: {
        milliseconds: Math.abs(ms),
        seconds: Math.abs(seconds),
        minutes: Math.abs(minutes),
        hours: Math.abs(hours),
        days: Math.abs(days),
        weeks: Math.abs(weeks),
        months: Math.abs(months),
        years: Math.abs(years),
      },
    };
  }
}

