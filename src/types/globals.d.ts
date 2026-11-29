// k6 provides a console global at runtime; declare the subset we use (no DOM lib needed).
declare const console: {
  log(...args: unknown[]): void;
  warn(...args: unknown[]): void;
  error(...args: unknown[]): void;
};
