# port-killer

> Find and kill processes on any port — cross-platform CLI tool

[![License: MIT](https://img.shields.io/badge/License-MIT-red.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/node-%3E%3D14-brightgreen)](https://nodejs.org)

## Install

```bash
npm install -g port-killer
```

Or run without installing:

```bash
npx port-killer 3000
```

## Usage

```
port-killer <port>           Kill process on specified port
port-killer <port> --force   Kill without confirmation prompt
port-killer --list <port>    Only list process info, don't kill
port-killer --help           Show help
```

## Examples

```bash
# Kill whatever is running on port 3000
port-killer 3000

# Kill on port 8080 without asking
port-killer 8080 --force

# Just check what's on port 5432
port-killer --list 5432
```

## Platforms

- Windows
- macOS
- Linux

## License

MIT
