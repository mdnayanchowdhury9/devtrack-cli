'use strict';
const { Command } = require('commander');
const chalk = require('chalk');

const program = new Command();

program
  .name('devtrack')
  .description(chalk.cyan('⏱  DevTrack') + ' — Track development time across projects')
  .version('1.0.0');

require('./commands/start')(program);
require('./commands/stop')(program);
require('./commands/status')(program);
require('./commands/log')(program);
require('./commands/report')(program);
require('./commands/projects')(program);
require('./commands/export')(program);

process.on('uncaughtException', (err) => {
  console.error(chalk.red('\n  ✗ Error:'), err.message);
  process.exit(1);
});

process.on('unhandledRejection', (err) => {
  console.error(chalk.red('\n  ✗ Error:'), err);
  process.exit(1);
});

program.parse();
