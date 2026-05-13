'use strict';
const chalk = require('chalk');
const { getDb } = require('../db');
const { formatDuration } = require('../utils');

module.exports = function (program) {
  const projects = program
    .command('projects')
    .alias('p')
    .description('Manage projects');

  // ── list ──────────────────────────────────────────────────
  projects
    .command('list')
    .alias('ls')
    .description('List all projects')
    .option('-a, --all', 'Include archived projects')
    .action((opts) => {
      const db = getDb();
      const where = opts.all ? '' : 'WHERE p.archived = 0';

      const rows = db
        .prepare(
          `SELECT p.*,
            COALESCE(SUM(CASE WHEN s.end_time IS NOT NULL
              THEN (julianday(s.end_time) - julianday(s.start_time)) * 86400
              ELSE 0 END), 0) AS total_seconds,
            COUNT(CASE WHEN s.end_time IS NOT NULL THEN 1 END) AS session_count
           FROM projects p
           LEFT JOIN sessions s ON s.project_id = p.id
           ${where}
           GROUP BY p.id
           ORDER BY total_seconds DESC`
        )
        .all();

      if (rows.length === 0) {
        console.log(
          chalk.dim('\n  No projects. Create one: ') +
            chalk.cyan('devtrack projects add <name>\n')
        );
        return;
      }

      console.log('');
      console.log(chalk.bold.white('  PROJECTS'));
      console.log(chalk.dim(`  ${'─'.repeat(50)}`));

      for (const p of rows) {
        const status = p.archived ? chalk.dim(' [archived]') : '';
        const time = formatDuration(p.total_seconds).padStart(8);
        const count = `${p.session_count} session${p.session_count !== 1 ? 's' : ''}`;

        console.log(
          `  ${chalk.hex(p.color)('●')} ${chalk.bold(p.name.padEnd(16))} ${chalk.white(time)}  ${chalk.dim(count.padStart(14))}${status}`
        );
      }
      console.log('');
    });

  // ── add ───────────────────────────────────────────────────
  projects
    .command('add <name>')
    .description('Create a new project')
    .option('-c, --color <hex>', 'Project color (hex)', '#3b82f6')
    .action((name, opts) => {
      const db = getDb();

      const exists = db
        .prepare('SELECT id FROM projects WHERE name = ? COLLATE NOCASE')
        .get(name);
      if (exists) {
        console.log(chalk.yellow(`\n  ⚠ Project "${name}" already exists.\n`));
        return;
      }

      db.prepare('INSERT INTO projects (name, color) VALUES (?, ?)').run(
        name,
        opts.color
      );
      console.log('');
      console.log(
        chalk.green('  ✓ Created: ') +
          chalk.bold(name) +
          ' ' +
          chalk.hex(opts.color)('●')
      );
      console.log('');
    });

  // ── archive ───────────────────────────────────────────────
  projects
    .command('archive <name>')
    .description('Archive a project')
    .action((name) => {
      const db = getDb();
      const result = db
        .prepare('UPDATE projects SET archived = 1 WHERE name = ? COLLATE NOCASE')
        .run(name);

      if (result.changes === 0) {
        console.log(chalk.red(`\n  ✗ Project "${name}" not found.\n`));
        return;
      }
      console.log(chalk.dim(`\n  ✓ Archived: ${name}\n`));
    });

  // ── unarchive ─────────────────────────────────────────────
  projects
    .command('unarchive <name>')
    .description('Restore an archived project')
    .action((name) => {
      const db = getDb();
      const result = db
        .prepare('UPDATE projects SET archived = 0 WHERE name = ? COLLATE NOCASE')
        .run(name);

      if (result.changes === 0) {
        console.log(chalk.red(`\n  ✗ Project "${name}" not found.\n`));
        return;
      }
      console.log(chalk.green(`\n  ✓ Restored: ${name}\n`));
    });

  // ── delete ────────────────────────────────────────────────
  projects
    .command('delete <name>')
    .description('Delete a project and all its sessions')
    .option('-f, --force', 'Skip confirmation')
    .action((name, opts) => {
      const db = getDb();
      const project = db
        .prepare('SELECT * FROM projects WHERE name = ? COLLATE NOCASE')
        .get(name);

      if (!project) {
        console.log(chalk.red(`\n  ✗ Project "${name}" not found.\n`));
        return;
      }

      const count = db
        .prepare('SELECT COUNT(*) AS c FROM sessions WHERE project_id = ?')
        .get(project.id).c;

      if (!opts.force) {
        console.log(
          chalk.yellow(`\n  ⚠ Delete "${name}" and ${count} session(s)?`)
        );
        console.log(
          chalk.dim('  Confirm with: ') +
            chalk.cyan(`devtrack projects delete ${name} --force\n`)
        );
        return;
      }

      db.prepare('DELETE FROM sessions WHERE project_id = ?').run(project.id);
      db.prepare('DELETE FROM projects WHERE id = ?').run(project.id);

      console.log(
        chalk.dim(`\n  ✓ Deleted: ${name} (${count} sessions removed)\n`)
      );
    });
};
