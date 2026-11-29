// Source: GDScript String.substr, String.hash (djb2), and sprintf (%)

/**
 * Godot `String.substr(from, len = -1)`: second arg is length, not end index.
 */
export function gdSubstr(str: string, from: number, len?: number): string {
  const start = from < 0 ? Math.max(0, str.length + from) : from;
  if (len === undefined || len < 0) {
    return str.slice(start);
  }
  return str.slice(start, start + len);
}

/**
 * Godot `String.hash()` uses djb2 32-bit unsigned hash over UTF-32 code points.
 */
export function godotStringHash(str: string): number {
  let hash = 5381;
  for (const ch of str) {
    const cp = ch.codePointAt(0) ?? 0;
    hash = (Math.imul(hash, 33) + cp) >>> 0;
  }
  return hash;
}

/**
 * Subset of GDScript `%` string formatting (`%s`, `%d`, `%0Nd`, `%.Nf`).
 */
export function gdSprintf(format: string, args: unknown | unknown[]): string {
  const list = Array.isArray(args) ? args : [args];
  let idx = 0;
  return format.replace(/%([0\-+]?)(\d*)(?:\.(\d+))?([sdif%])/g, (full, flag: string, widthStr: string, precStr: string, spec: string) => {
    if (spec === "%") return "%";
    const val = idx < list.length ? list[idx++] : undefined;
    if (spec === "s") {
      return val === undefined || val === null ? "" : String(val);
    }
    if (spec === "d" || spec === "i") {
      const n = typeof val === "number" ? Math.trunc(val) : Math.trunc(Number(val ?? 0));
      const sign = n < 0 ? "-" : "";
      const digits = Math.abs(n).toString();
      const width = widthStr ? Number(widthStr) : 0;
      if (width > digits.length + sign.length) {
        const padChar = flag === "0" ? "0" : " ";
        if (padChar === "0") {
          return sign + digits.padStart(width - sign.length, "0");
        }
        return (sign + digits).padStart(width, " ");
      }
      return sign + digits;
    }
    if (spec === "f") {
      const n = typeof val === "number" ? val : Number(val ?? 0);
      const prec = precStr ? Number(precStr) : 6;
      return n.toFixed(prec);
    }
    return full;
  });
}

export function gdStr(value: unknown): string {
  if (value === null || value === undefined) return "<null>";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean" || typeof value === "bigint") {
    return String(value);
  }
  return JSON.stringify(value);
}
