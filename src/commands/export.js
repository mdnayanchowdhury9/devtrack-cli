'use strict';
const chalk = require('chalk');
const fs = require('fs');
const path = require('path');
const { format, parseISO } = require('date-fns');
const { getDb } = require('../db');
const { formatDuration, calcDuration, getDateRange } = require('../utils');

module.exports = function (program) {
  program
    .command('export')
    .description('Export session data as CSV or JSON')
    .option('-f, --format <type>', 'Format: csv or json', 'csv')
    .option('-o, --output <file>', 'Output file (default: stdout)')
    .option('-w, --week', 'This week')
    .option('-m, --month', 'This month')
    .option('-y, --year', 'This year')
    .option('-p, --project <name>', 'Filter by project')
    .action((opts) => {
      const db = getDb();

      let query = `
        SELECT s.id, s.start_time, s.end_time, s.description,
               p.name AS project, p.color
        FROM sessions s JOIN projects p ON p.id = s.project_id
        WHERE s.end_time IS NOT NULL`;
      const params = [];

      if (opts.week || opts.month || opts.year) {
        const period = opts.week ? 'week' : opts.month ? 'month' : 'year';
        const range = getDateRange(period);
        query += ' AND s.start_time >= ? AND s.start_time <= ?';
        params.push(range.start, range.end);
      }

      if (opts.project) {
        query += ' AND p.name = ? COLLATE NOCASE';
        params.push(opts.project);
      }

      query += ' ORDER BY s.start_time DESC';

      const rows = db.prepare(query).all(...params);

      if (rows.length === 0) {
        console.log(chalk.dim('\n  No sessions to export.\n'));
        return;
      }

      let output;

      if (opts.format === 'json') {
        const data = rows.map((r) => {
          const dur = calcDuration(r.start_time, r.end_time);
          return {
            id: r.id,
            project: r.project,
            date: format(parseISO(r.start_time), 'yyyy-MM-dd'),
            start: r.start_time,
            end: r.end_time,
            duration_seconds: dur,
            duration: formatDuration(dur),
            description: r.description || '',
          };
        });
        output = JSON.stringify(data, null, 2);
      } else {
        // CSV
        const header =
          'id,project,date,start,end,duration_seconds,duration,description';
        const csvRows = rows.map((r) => {
          const dur = calcDuration(r.start_time, r.end_time);
          const proj = r.project.replace(/"/g, '""');
          const desc = (r.description || '').replace(/"/g, '""');
          const dateStr = format(parseISO(r.start_time), 'yyyy-MM-dd');
          return [
            r.id,
            `"${proj}"`,
            dateStr,
            r.start_time,
            r.end_time,
            dur,
            formatDuration(dur),
            `"${desc}"`,
          ].join(',');
        });
        output = [header, ...csvRows].join('\n');
      }

      if (opts.output) {
        const absPath = path.resolve(opts.output);
        fs.writeFileSync(absPath, output, 'utf8');
        console.log(
          chalk.green(`\n  ✓ Exported ${rows.length} sessions to ${absPath}\n`)
        );
      } else {
        console.log(output);
      }
    });
};
