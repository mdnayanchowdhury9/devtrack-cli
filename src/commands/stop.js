'use strict';
const chalk = require('chalk');
const { getDb } = require('../db');
const { toLocalISO, formatDuration, calcDuration } = require('../utils');

module.exports = function (program) {
  program
    .command('stop')
    .description('Stop the current tracking session')
    .option('-d, --description <desc>', 'Add or update session description')
    .action((opts) => {
      const db = getDb();

      const active = db
        .prepare(
          `SELECT s.*, p.name AS project_name, p.color
           FROM sessions s JOIN projects p ON p.id = s.project_id
           WHERE s.end_time IS NULL`
        )
        .get();

      if (!active) {
        console.log(chalk.yellow('\n  ⚠ No active session.'));
        console.log(
          chalk.dim('  Start one: ') + chalk.cyan('devtrack start <project>\n')
        );
        return;
      }

      const now = toLocalISO();

      if (opts.description) {
        db.prepare(
          'UPDATE sessions SET end_time = ?, description = ? WHERE id = ?'
        ).run(now, opts.description, active.id);
      } else {
        db.prepare('UPDATE sessions SET end_time = ? WHERE id = ?').run(
          now,
          active.id
        );
      }

      const seconds = calcDuration(active.start_time, now);

      console.log('');
      console.log(chalk.red('  ■ Stopped: ') + chalk.bold(active.project_name));
      console.log(
        chalk.dim('    Duration:    ') + chalk.bold(formatDuration(seconds))
      );
      console.log(
        chalk.dim('    Description: ') +
          (opts.description || active.description || '—')
      );
      console.log('');
    });
};
