'use strict';
const chalk = require('chalk');
const { format, parseISO } = require('date-fns');
const { getDb } = require('../db');
const {
  formatDuration,
  getDateRange,
  createBar,
  calcDuration,
} = require('../utils');

function centerText(text, width) {
  const padLeft = Math.floor((width - text.length) / 2);
  const padRight = width - text.length - padLeft;
  return (
    ' '.repeat(Math.max(0, padLeft)) +
    text +
    ' '.repeat(Math.max(0, padRight))
  );
}

module.exports = function (program) {
  program
    .command('report')
    .alias('r')
    .description('Generate time tracking reports')
    .option('-t, --today', 'Today (default)')
    .option('--yesterday', 'Yesterday')
    .option('-w, --week', 'This week')
    .option('-m, --month', 'This month')
    .option('-y, --year', 'This year')
    .option('-p, --project <name>', 'Filter by project')
    .option('--sessions', 'Include recent sessions list')
    .action((opts) => {
      const db = getDb();

      // Determine reporting period
      let period = 'today';
      if (opts.yesterday) period = 'yesterday';
      if (opts.week) period = 'week';
      if (opts.month) period = 'month';
      if (opts.year) period = 'year';

      const { start, end, label } = getDateRange(period);
      const params = [start, end];

      // Optional project filter
      let projectFilter = '';
      if (opts.project) {
        const proj = db
          .prepare('SELECT id FROM projects WHERE name = ? COLLATE NOCASE')
          .get(opts.project);
        if (!proj) {
          console.log(
            chalk.red(`\n  ✗ Project "${opts.project}" not found.\n`)
          );
          process.exit(1);
        }
        projectFilter = 'AND s.project_id = ?';
        params.push(proj.id);
      }

      // ── Query: project totals ─────────────────────────────
      const projectRows = db
        .prepare(
          `SELECT p.name, p.color,
            SUM((julianday(s.end_time) - julianday(s.start_time)) * 86400) AS total_seconds,
            COUNT(*) AS session_count
           FROM sessions s
           JOIN projects p ON p.id = s.project_id
           WHERE s.start_time >= ? AND s.start_time <= ?
             AND s.end_time IS NOT NULL
             ${projectFilter}
           GROUP BY p.id
           ORDER BY total_seconds DESC`
        )
        .all(...params);

      if (projectRows.length === 0) {
        console.log(chalk.dim(`\n  No tracked time for ${label}.\n`));
        return;
      }

      const grandTotal = projectRows.reduce(
        (sum, p) => sum + p.total_seconds,
        0
      );
      const maxProjectSec = Math.max(
        ...projectRows.map((p) => p.total_seconds)
      );

      // ── Query: daily breakdown ────────────────────────────
      const dailyRows = db
        .prepare(
          `SELECT date(s.start_time) AS day,
            SUM((julianday(s.end_time) - julianday(s.start_time)) * 86400) AS total_seconds,
            COUNT(*) AS session_count
           FROM sessions s
           WHERE s.start_time >= ? AND s.start_time <= ?
             AND s.end_time IS NOT NULL
             ${projectFilter}
           GROUP BY date(s.start_time)
           ORDER BY day`
        )
        .all(...params);

      const maxDailySec = Math.max(...dailyRows.map((d) => d.total_seconds), 1);

      // ── Compute statistics ────────────────────────────────
      const totalSessions = projectRows.reduce(
        (sum, p) => sum + p.session_count,
        0
      );
      const avgSession =
        totalSessions > 0 ? Math.round(grandTotal / totalSessions) : 0;
      const topProject = projectRows[0];
      const mostActiveDay = dailyRows.reduce(
        (best, d) => (d.total_seconds > (best ? best.total_seconds : 0) ? d : best),
        null
      );

      // ── Render report ─────────────────────────────────────

      const BOX_W = 56;
      const SEP = chalk.dim(`  ${'─'.repeat(52)}`);

      console.log('');

      // Header box
      console.log(chalk.bold.cyan(`  ╭${'─'.repeat(BOX_W)}╮`));
      console.log(
        chalk.bold.cyan('  │') +
          chalk.bold.white(
            centerText(`DEVTRACK · ${period.toUpperCase()} REPORT`, BOX_W)
          ) +
          chalk.bold.cyan('│')
      );
      console.log(
        chalk.bold.cyan('  │') +
          chalk.dim(centerText(label, BOX_W)) +
          chalk.bold.cyan('│')
      );
      console.log(chalk.bold.cyan(`  ╰${'─'.repeat(BOX_W)}╯`));
      console.log('');

      // ── Projects section ──────────────────────────────────
      console.log(chalk.bold.white('  PROJECTS'));
      console.log(SEP);

      for (const p of projectRows) {
        const pct = Math.round((p.total_seconds / grandTotal) * 100);
        const bar = createBar(p.total_seconds, maxProjectSec, 20);
        const name =
          p.name.length > 14
            ? p.name.slice(0, 13) + '…'
            : p.name.padEnd(14);
        const time = formatDuration(p.total_seconds).padStart(8);

        console.log(
          `  ${chalk.hex(p.color)(bar)}  ${chalk.hex(p.color)(name)} ${chalk.white(time)}  ${chalk.dim(pct + '%')}`
        );
      }
      console.log('');

      // ── Daily breakdown (multi-day periods only) ──────────
      if (dailyRows.length > 1) {
        console.log(chalk.bold.white('  DAILY BREAKDOWN'));
        console.log(SEP);

        for (const d of dailyRows) {
          const dayLabel = format(parseISO(d.day), 'EEE dd');
          const bar = createBar(d.total_seconds, maxDailySec, 20);
          const time = formatDuration(d.total_seconds).padStart(8);
          const count = `${d.session_count} session${d.session_count !== 1 ? 's' : ''}`;

          console.log(
            `  ${chalk.dim(dayLabel)}  ${chalk.cyan(bar)}  ${chalk.white(time)}  ${chalk.dim(count.padStart(12))}`
          );
        }
        console.log('');
      }

      // ── Summary ───────────────────────────────────────────
      console.log(chalk.bold.white('  SUMMARY'));
      console.log(SEP);

      const summaryRow = (label, value) => {
        console.log(
          `  ${chalk.dim(label.padEnd(20))} ${chalk.bold.white(value)}`
        );
      };

      summaryRow('Total Time', formatDuration(grandTotal));
      summaryRow('Sessions', String(totalSessions));
      summaryRow('Avg Session', formatDuration(avgSession));

      if (mostActiveDay && dailyRows.length > 1) {
        summaryRow(
          'Most Active',
          `${format(parseISO(mostActiveDay.day), 'EEEE')} (${formatDuration(mostActiveDay.total_seconds)})`
        );
      }

      summaryRow(
        'Top Project',
        `${topProject.name} (${formatDuration(topProject.total_seconds)})`
      );

      // ── Recent sessions (optional) ────────────────────────
      if (opts.sessions) {
        console.log('');
        console.log(chalk.bold.white('  RECENT SESSIONS'));
        console.log(SEP);

        const sessRows = db
          .prepare(
            `SELECT s.*, p.name AS project_name, p.color
             FROM sessions s
             JOIN projects p ON p.id = s.project_id
             WHERE s.start_time >= ? AND s.start_time <= ?
               AND s.end_time IS NOT NULL
               ${projectFilter}
             ORDER BY s.start_time DESC
             LIMIT 15`
          )
          .all(...params);

        for (const s of sessRows) {
          const day = format(parseISO(s.start_time), 'MMM dd');
          const t1 = format(parseISO(s.start_time), 'HH:mm');
          const t2 = format(parseISO(s.end_time), 'HH:mm');
          const dur = formatDuration(
            calcDuration(s.start_time, s.end_time)
          ).padStart(7);
          const proj = (
            s.project_name.length > 12
              ? s.project_name.slice(0, 11) + '…'
              : s.project_name
          ).padEnd(12);
          const desc = s.description ? ` "${s.description}"` : '';

          console.log(
            `  ${chalk.dim(day)} ${chalk.dim(t1 + '-' + t2)}  ${chalk.hex(s.color)(proj)} ${chalk.white(dur)}${chalk.dim(desc)}`
          );
        }
      }

      console.log('');
    });
};
