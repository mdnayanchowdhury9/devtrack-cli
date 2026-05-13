# DevTrack CLI

Command-line tool for tracking development time across projects with rich
terminal reports.

## Features

- **Time tracking** — start/stop sessions linked to projects
- **Manual logging** — record past work with flexible duration formats
- **Rich reports** — project breakdowns, daily charts, and summary stats
- **Project management** — create, archive, color-code projects
- **Data export** — CSV or JSON for external analysis
- **Zero config** — works immediately, data stored locally in SQLite

## Installation

```bash
git clone https://github.com/mdnayanchowdhury9/devtrack-cli.git
cd devtrack-cli
npm install

# Link globally so you can run `devtrack` from anywhere
npm link
```
# Prerequisites

- Node.js >= 16
- A C++ compiler for better-sqlite3 native bindings:
- macOS: ``xcode-select --install``
- Ubuntu/Debian: ``sudo apt install build-essential``
- Windows: run ``npm install -g windows-build-tools`` in an admin shell
## Run It

```bash
cd devtrack-cli
npm install
node bin/devtrack.js start demo -d "first test"
node bin/devtrack.js status
node bin/devtrack.js stop
node bin/devtrack.js report --sessions
```

## Quick Start

```txt
devtrack start my-project          # start tracking
devtrack status                    # see what's running
devtrack stop                      # stop tracking
devtrack report                    # view today's report
devtrack report -w                 # view this week
```

## Commands

### Time Tracking
```txt
devtrack start <project>              Start tracking (auto-creates project)
devtrack start <project> -d "desc"    Start with a description
devtrack stop                         Stop the active session
devtrack stop -d "finished"           Stop and attach a description
devtrack status                       Show the active session
devtrack log <project> 2h30m          Log time manually
devtrack log <project> 45m -d "PR"    Manual log with description
devtrack log <project> 1:30 --date 2024-01-15   Log for a specific date
```

### Reports
```txt
devtrack report                       Today (default)
devtrack report -t                    Today
devtrack report --yesterday           Yesterday
devtrack report -w                    This week
devtrack report -m                    This month
devtrack report -y                    This year
devtrack report -p my-project         Filter by project
devtrack report -w --sessions         Include session list

```

### Projects
```txt
devtrack projects list                          List active projects
devtrack projects list -a                       Include archived projects
devtrack projects add <name>                    Create a project
devtrack projects add <name> -c "#e11d48"     With custom color
devtrack projects archive <name>                Archive
devtrack projects unarchive <name>              Restore
devtrack projects delete <name> -f              Delete (requires --force)
```

### Export
devtrack export                       CSV to stdout                 
devtrack export -f json               JSON to stdout
devtrack export -o sessions.csv       Write to file
devtrack export -m -p my-project      This month, one project only


### Duration Formats
| Input       	| Meaning        |
|---------------|----------------|
| 2h30m	        | 2 hours 30 min |
| 1h	        | 1 hour         |
| 45m	        | 45 minutes     |
| 1:30	        | 1 hour 30 min  |
| 90	        | 90 minutes     |
