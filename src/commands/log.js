'use strict';
const chalk = require('chalk');
const { getDb } = require('../db');
const { toLocalISO, formatDuration, parseDuration } = require('../utils');

module.exports = function (program) {
  program
    .command('log <project> <duration>')
    .description('Log time manually (e.g., devtrack log my-app 2h30m)')
    .option('-d, --description <desc>', 'Session description')
    .option('--date <date>', 'Date (YYYY-MM-DD), defaults to today')
    .action((projectName, durationStr, opts) => {
      const db = getDb();

      const seconds = parseDuration(durationStr);
      if (seconds <= 0) {
        console.log(
          chalk.red('\n  ✗ Invalid duration. Examples: 2h30m, 1h, 45m, 90\n')
        );
        process.exit(1);
      }

      // Find or create project
      let project = db
        .prepare('SELECT * FROM projects WHERE name = ? COLLATE NOCASE')
        .get(projectName);

      if (!project) {
        const result = db
          .prepare('INSERT INTO projects (name) VALUES (?)')
          .run(projectName);
        project = db
          .prepare('SELECT * FROM projects WHERE id = ?')
          .get(result.lastInsertRowid);
        console.log(chalk.dim('  + New project: ') + chalk.bold(projectName));
      }

      // Calculate start and end times
      let endTime = new Date();
      if (opts.date) {
        const parts = opts.date.split('-');
        endTime = new Date(
          parseInt(parts[0]),
          parseInt(parts[1]) - 1,
          parseInt(parts[2]),
          endTime.getHours(),
          endTime.getMinutes(),
          endTime.getSeconds()
        );
      }
      const startTime = new Date(endTime.getTime() - seconds * 1000);

      db.prepare(
        'INSERT INTO sessions (project_id, start_time, end_time, description) VALUES (?, ?, ?, ?)'
      ).run(
        project.id,
        toLocalISO(startTime),
        toLocalISO(endTime),
        opts.description || ''
      );

      console.log('');
      console.log(
        chalk.green('  ✓ Logged ') +
          chalk.bold(formatDuration(seconds)) +
          chalk.dim(' → ') +
          chalk.bold(project.name)
      );
      if (opts.description) {
        console.log(chalk.dim(`    ${opts.description}`));
      }
      console.log('');
    });
};
