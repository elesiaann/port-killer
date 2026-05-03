#!/usr/bin/env node

'use strict';

const { execSync, exec } = require('child_process');
const readline = require('readline');

const args = process.argv.slice(2);
const platform = process.platform;

function printHelp() {
  console.log(`
port-killer — Find and kill processes on any port

Usage:
  port-killer <port>           Kill process on specified port
  port-killer <port> --force   Kill without confirmation prompt
  port-killer --list <port>    Only list process info, don't kill
  port-killer --help           Show this help message

Examples:
  port-killer 3000
  port-killer 8080 --force
  port-killer --list 5432
`);
}

function getProcessOnPort(port) {
  try {
    if (platform === 'win32') {
      const output = execSync(
        `netstat -ano | findstr :${port}`,
        { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }
      );
      const lines = output.trim().split('\n');
      const pids = new Set();
      for (const line of lines) {
        const parts = line.trim().split(/\s+/);
        const localAddr = parts[1] || '';
        const state = parts[3] || '';
        const pid = parts[4] || parts[3];
        // Match exact port (avoid matching 3000 inside 30000)
        if (localAddr.endsWith(`:${port}`) && pid && /^\d+$/.test(pid.trim())) {
          pids.add(pid.trim());
        }
      }
      if (pids.size === 0) return null;

      const results = [];
      for (const pid of pids) {
        try {
          const taskInfo = execSync(
            `tasklist /FI "PID eq ${pid}" /FO CSV /NH`,
            { encoding: 'utf8' }
          );
          const match = taskInfo.match(/"([^"]+)","(\d+)"/);
          if (match) {
            results.push({ pid, name: match[1] });
          } else {
            results.push({ pid, name: 'Unknown' });
          }
        } catch {
          results.push({ pid, name: 'Unknown' });
        }
      }
      return results;

    } else {
      // macOS / Linux
      const output = execSync(
        `lsof -iTCP:${port} -sTCP:LISTEN -n -P 2>/dev/null || lsof -i:${port} -n -P 2>/dev/null`,
        { encoding: 'utf8' }
      );
      const lines = output.trim().split('\n').slice(1); // skip header
      if (!lines.length || !lines[0]) return null;

      const results = [];
      const seen = new Set();
      for (const line of lines) {
        const parts = line.trim().split(/\s+/);
        const name = parts[0];
        const pid = parts[1];
        if (pid && !seen.has(pid)) {
          seen.add(pid);
          results.push({ pid, name });
        }
      }
      return results.length ? results : null;
    }
  } catch {
    return null;
  }
}

function killProcess(pid) {
  try {
    if (platform === 'win32') {
      execSync(`taskkill /PID ${pid} /F`, { stdio: 'pipe' });
    } else {
      execSync(`kill -9 ${pid}`, { stdio: 'pipe' });
    }
    return true;
  } catch (err) {
    return false;
  }
}

function confirm(message) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question(message, (answer) => {
      rl.close();
      resolve(answer.trim().toLowerCase());
    });
  });
}

async function main() {
  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    printHelp();
    process.exit(0);
  }

  const listOnly = args.includes('--list');
  const force = args.includes('--force') || args.includes('-f');

  const portArg = args.find((a) => /^\d+$/.test(a));
  if (!portArg) {
    console.error('Error: Please provide a valid port number.');
    printHelp();
    process.exit(1);
  }

  const port = parseInt(portArg, 10);
  if (port < 1 || port > 65535) {
    console.error(`Error: Port must be between 1 and 65535. Got: ${port}`);
    process.exit(1);
  }

  console.log(`\nSearching for process on port ${port}...\n`);

  const processes = getProcessOnPort(port);

  if (!processes || processes.length === 0) {
    console.log(`No process found running on port ${port}.`);
    process.exit(0);
  }

  for (const proc of processes) {
    console.log(`  Process : ${proc.name}`);
    console.log(`  PID     : ${proc.pid}`);
    console.log(`  Port    : ${port}\n`);
  }

  if (listOnly) {
    process.exit(0);
  }

  let shouldKill = force;

  if (!force) {
    const pidsStr = processes.map((p) => p.pid).join(', ');
    const answer = await confirm(`Kill process(es) with PID ${pidsStr}? [y/N] `);
    shouldKill = answer === 'y' || answer === 'yes';
  }

  if (!shouldKill) {
    console.log('Aborted.');
    process.exit(0);
  }

  let anyFailed = false;
  for (const proc of processes) {
    const success = killProcess(proc.pid);
    if (success) {
      console.log(`Killed PID ${proc.pid} (${proc.name}) on port ${port}.`);
    } else {
      console.error(`Failed to kill PID ${proc.pid}. Try running with elevated privileges.`);
      anyFailed = true;
    }
  }

  process.exit(anyFailed ? 1 : 0);
}

main().catch((err) => {
  console.error('Unexpected error:', err.message);
  process.exit(1);
});
