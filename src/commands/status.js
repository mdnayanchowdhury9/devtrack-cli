'use strict';
const chalk = require('chalk');
const { getDb } = require('../db');
const { toLocalISO, formatDuration, calcDuration } = require('../utils');

module.exports = function (program) {
  program
    .command('status')
    .description('Show current tracking status')
    .action(() => {
      const db = getDb();

      const active = db
        .prepare(
          `SELECT s.*, p.name AS project_name, p.color
           FROM sessions s JOIN projects p ON p.id = s.project_id
           WHERE s.end_time IS NULL`
        )
        .get();

      if (!active) {
        console.log(chalk.dim('\n  ○ No active session.'));
        console.log(
          chalk.dim('  Start tracking: ') +
            chalk.cyan('devtrack start <project>\n')
        );
        return;
      }

      const elapsed = calcDuration(active.start_time, toLocalISO());

      console.log('');
      console.log(
        chalk.green('  ● Tracking: ') +
          chalk.bold.hex(active.color)(active.project_name)
      );
      console.log(
        chalk.dim('    Started:    ') +
          new Date(active.start_time).toLocaleTimeString()
      );
      console.log(
        chalk.dim('    Elapsed:    ') + chalk.bold(formatDuration(elapsed))
      );
      if (active.description) {
        console.log(chalk.dim('    Note:       ') + active.description);
      }
      console.log('');
    });
};
