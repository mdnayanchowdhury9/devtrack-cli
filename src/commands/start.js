'use strict';
const chalk = require('chalk');
const { getDb } = require('../db');
const { toLocalISO, formatDuration, calcDuration } = require('../utils');

module.exports = function (program) {
  program
    .command('start <project>')
    .description('Start tracking time for a project')
    .option('-d, --description <desc>', 'Session description')
    .action((projectName, opts) => {
      const db = getDb();

      // Auto-stop any active session
      const active = db
        .prepare(
          `SELECT s.id, s.start_time, s.description, p.name AS project_name
           FROM sessions s JOIN projects p ON p.id = s.project_id
           WHERE s.end_time IS NULL`
        )
        .get();

      if (active) {
        const now = toLocalISO();
        db.prepare('UPDATE sessions SET end_time = ? WHERE id = ?').run(now, active.id);
        const seconds = calcDuration(active.start_time, now);
        console.log(
          chalk.dim('\n  ■ Auto-stopped: ') +
            chalk.bold(active.project_name) +
            chalk.dim(` (${formatDuration(seconds)})`)
        );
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
        console.log(chalk.dim('\n  + New project: ') + chalk.bold(projectName));
      }

      if (project.archived) {
        console.log(chalk.red(`\n  ✗ Project "${projectName}" is archived.`));
        console.log(
          chalk.dim('    Restore with: ') +
            chalk.cyan(`devtrack projects unarchive ${projectName}\n`)
        );
        process.exit(1);
      }

      // Insert new session
      const now = toLocalISO();
      db.prepare(
        'INSERT INTO sessions (project_id, start_time, description) VALUES (?, ?, ?)'
      ).run(project.id, now, opts.description || '');

      console.log('');
      console.log(chalk.green('  ▶ Tracking: ') + chalk.bold(project.name));
      if (opts.description) {
        console.log(chalk.dim(`    ${opts.description}`));
      }
      console.log(chalk.dim(`    Started at ${new Date().toLocaleTimeString()}`));
      console.log('');
    });
};
