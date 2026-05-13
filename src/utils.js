'use strict';
const {
  format, parseISO,
  startOfDay, endOfDay,
  startOfWeek, endOfWeek,
  startOfMonth, endOfMonth,
  subDays, isToday, isYesterday,
} = require('date-fns');

const PROJECT_COLORS = [
  '#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6',
  '#ec4899', '#06b6d4', '#f97316', '#14b8a6', '#a855f7',
  '#84cc16', '#e11d48', '#0ea5e9', '#d946ef', '#eab308',
];

function getProjectColor(index) {
  return PROJECT_COLORS[index % PROJECT_COLORS.length];
}

/**
 * Convert a Date object to a local ISO string "YYYY-MM-DDTHH:MM:SS"
 * No timezone suffix — represents local wall-clock time.
 */
function toLocalISO(date) {
  const d = date || new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` +
    `T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
  );
}

/**
 * Format seconds into human-readable duration: "2h 30m"
 */
function formatDuration(totalSeconds) {
  if (!totalSeconds || totalSeconds <= 0) return '0m';
  totalSeconds = Math.round(totalSeconds);
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  const parts = [];
  if (h > 0) parts.push(`${h}h`);
  if (m > 0) parts.push(`${m}m`);
  if (h === 0 && m === 0) parts.push(`${s}s`);
  return parts.join(' ') || '0m';
}

/**
 * Parse a duration string into seconds.
 * Accepts: "2h30m", "1h 30m", "45m", "1:30", "90" (minutes)
 */
function parseDuration(str) {
  if (!str) return 0;
  str = String(str).trim().toLowerCase();

  // HH:MM format
  const colonMatch = str.match(/^(\d+):(\d{1,2})$/);
  if (colonMatch) {
    return parseInt(colonMatch[1]) * 3600 + parseInt(colonMatch[2]) * 60;
  }

  let total = 0;
  const h = str.match(/(\d+)\s*h/);
  const m = str.match(/(\d+)\s*m/);
  const s = str.match(/(\d+)\s*s/);

  if (h) total += parseInt(h[1]) * 3600;
  if (m) total += parseInt(m[1]) * 60;
  if (s) total += parseInt(s[1]);

  // Bare number → treat as minutes
  if (total === 0 && /^\d+(\.\d+)?$/.test(str)) {
    total = Math.round(parseFloat(str) * 60);
  }

  return total;
}

/**
 * Create an ASCII bar using block characters.
 */
function createBar(value, max, width) {
  width = width || 20;
  if (max <= 0) return '░'.repeat(width);
  const filled = Math.round((value / max) * width);
  return '█'.repeat(Math.max(0, Math.min(filled, width)));
}

/**
 * Return { start, end, label } for a reporting period.
 * start/end are local ISO strings suitable for SQLite comparison.
 */
function getDateRange(period) {
  const now = new Date();
  switch (period) {
    case 'today':
      return {
        start: toLocalISO(startOfDay(now)),
        end: toLocalISO(endOfDay(now)),
        label: format(now, 'EEEE, MMMM d, yyyy'),
      };
    case 'yesterday': {
      const y = subDays(now, 1);
      return {
        start: toLocalISO(startOfDay(y)),
        end: toLocalISO(endOfDay(y)),
        label: format(y, 'EEEE, MMMM d, yyyy'),
      };
    }
    case 'week': {
      const ws = startOfWeek(now, { weekStartsOn: 1 });
      const we = endOfWeek(now, { weekStartsOn: 1 });
      return {
        start: toLocalISO(ws),
        end: toLocalISO(we),
        label: `Week of ${format(ws, 'MMMM d, yyyy')}`,
      };
    }
    case 'month': {
      const ms = startOfMonth(now);
      return {
        start: toLocalISO(ms),
        end: toLocalISO(endOfDay(now)),
        label: format(now, 'MMMM yyyy'),
      };
    }
    case 'year':
      return {
        start: `${now.getFullYear()}-01-01T00:00:00`,
        end: toLocalISO(endOfDay(now)),
        label: String(now.getFullYear()),
      };
    default:
      return {
        start: toLocalISO(startOfDay(now)),
        end: toLocalISO(endOfDay(now)),
        label: format(now, 'EEEE, MMMM d, yyyy'),
      };
  }
}

/**
 * Format a local-ISO date string for short display (e.g., "Jan 07").
 */
function formatDate(sqliteDate) {
  if (!sqliteDate) return '';
  const d = new Date(sqliteDate);
  if (isToday(d)) return 'Today';
  if (isYesterday(d)) return 'Ystrday';
  return format(d, 'MMM dd');
}

/**
 * Format a local-ISO date string as time-of-day (e.g., "14:30").
 */
function formatTime(sqliteDate) {
  if (!sqliteDate) return '';
  return format(new Date(sqliteDate), 'HH:mm');
}

/**
 * Duration in seconds between two local-ISO date strings.
 */
function calcDuration(startStr, endStr) {
  if (!startStr || !endStr) return 0;
  return Math.round((new Date(endStr) - new Date(startStr)) / 1000);
}

module.exports = {
  PROJECT_COLORS,
  getProjectColor,
  toLocalISO,
  formatDuration,
  parseDuration,
  createBar,
  getDateRange,
  formatDate,
  formatTime,
  calcDuration,
};
