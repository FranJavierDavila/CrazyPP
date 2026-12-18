export class Logger {
  constructor(private readonly debugEnabled: boolean = false) {}

  private write(level: string, msg: string, fields?: Record<string, unknown>): void {
    const entry = {
      ts: new Date().toISOString(),
      level,
      msg,
      ...(fields || {}),
    };
    const line = JSON.stringify(entry);
    if (level === 'error') {
      process.stderr.write(line + '\n');
    } else {
      process.stdout.write(line + '\n');
    }
  }

  info(msg: string, fields?: Record<string, unknown>): void {
    this.write('info', msg, fields);
  }

  warn(msg: string, fields?: Record<string, unknown>): void {
    this.write('warn', msg, fields);
  }

  error(msg: string, fields?: Record<string, unknown>): void {
    this.write('error', msg, fields);
  }

  debug(msg: string, fields?: Record<string, unknown>): void {
    if (this.debugEnabled) {
      this.write('debug', msg, fields);
    }
  }
}
