export interface ArgOption {
  alias?: string;
  type?: "string" | "number" | "boolean";
  default?: unknown;
  required?: boolean;
  description?: string;
}

export interface ArgDefinition {
  [key: string]: ArgOption;
}

export type ArgResult<T extends ArgDefinition> = {
  [K in keyof T]: T[K] extends { type: "boolean" } ? boolean
    : T[K] extends { type: "number" } ? number
      : T[K] extends { default: infer D } ? D
        : string;
} & { _: string[] };

export class BunArgsError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "BunArgsError";
  }
}

function coerce(value: string, type?: "string" | "number" | "boolean"): unknown {
  switch (type) {
    case "boolean": {
      const v = value.toLowerCase();
      if (v === "true" || v === "1" || v === "") return true;
      if (v === "false" || v === "0") return false;
      throw new BunArgsError(`Expected a boolean, got "${value}"`);
    }
    case "number": {
      if (value === "") throw new BunArgsError(`Expected a number, got ""`);
      const n = Number(value);
      if (!Number.isFinite(n)) throw new BunArgsError(`Expected a number, got "${value}"`);
      return n;
    }
    default: return value;
  }
}

export function parseArgs<T extends ArgDefinition>(def: T, argv = Bun.argv.slice(2)): ArgResult<T> {
  const result: Record<string, unknown> = { _: [] };
  const errors: string[] = [];

  const keyMap = new Map<string, string>();
  for (const [key, opt] of Object.entries(def)) {
    if (key === "_") continue;
    keyMap.set(key, key);
    if (opt.alias) keyMap.set(opt.alias, key);
    if (opt.default !== undefined) result[key] = opt.default;
  }

  let i = 0;
  while (i < argv.length) {
    const arg = argv[i]!;

    if (arg === "--") {
      // End-of-options marker — rest are positionals
      i++;
      for (; i < argv.length; i++) {
        (result._ as string[]).push(argv[i]!);
      }
      break;
    }

    const isNegativeNum = /^-\d+(\.\d+)?$/.test(arg);

    if (arg.startsWith("--")) {
      const eqIdx = arg.indexOf("=");
      const name = eqIdx >= 0 ? arg.slice(2, eqIdx) : arg.slice(2);
      const key = keyMap.get(name);

      if (key) {
        const opt = def[key]!;
        let value: string;
        if (eqIdx >= 0) {
          value = arg.slice(eqIdx + 1);
        } else if (opt.type === "boolean") {
          if (i + 1 < argv.length && /^(true|false|0|1)$/i.test(argv[i + 1]!)) {
            i++;
            value = argv[i]!;
          } else {
            value = "true";
          }
        } else {
          if (i + 1 < argv.length && !/^-\d+(\.\d+)?$/.test(argv[i + 1]!) && argv[i + 1]!.startsWith("-")) {
            errors.push(`Missing value for --${name}`);
            continue;
          }
          i++;
          if (i >= argv.length) {
            errors.push(`Missing value for --${name}`);
            continue;
          }
          value = argv[i]!;
        }
        result[key] = coerce(value, opt.type);
      }
    } else if (arg.startsWith("-") && arg.length === 2 && !isNegativeNum) {
      // Single short flag: -v
      const key = keyMap.get(arg[1]!);
      if (key) {
        const opt = def[key]!;
        if (opt.type === "boolean") {
          if (i + 1 < argv.length && /^(true|false|0|1)$/i.test(argv[i + 1]!)) {
            i++;
            result[key] = coerce(argv[i]!, opt.type);
          } else {
            result[key] = true;
          }
        } else {
          i++;
          if (i >= argv.length) {
            errors.push(`Missing value for -${arg[1]}`);
            continue;
          }
          result[key] = coerce(argv[i]!, opt.type);
        }
      } else {
        errors.push(`Unknown flag: -${arg[1]}`);
      }
    } else if (arg.startsWith("-") && arg.length > 2 && !isNegativeNum) {
      // Grouped short flags: -abc or -p8080
      // Try parsing as -<flag><value> first (e.g., -p8080)
      const firstKey = keyMap.get(arg[1]!);
      if (firstKey) {
        const opt = def[firstKey]!;
        if (opt.type !== "boolean") {
          // -p8080 or -p 8080 → flag="p", value="8080"
          if (arg.length > 2) {
            result[firstKey] = coerce(arg.slice(2), opt.type);
          } else {
            i++;
            if (i >= argv.length) {
              errors.push(`Missing value for -${arg[1]}`);
              continue;
            }
            result[firstKey] = coerce(argv[i]!, opt.type);
          }
          } else {
          // Grouped flags: check type PER character
          const chars = arg.slice(1);
          let valueKey: string | null = null;
          let valueOpt: ArgOption | null = null;
          let valuePart = "";
          for (let j = 0; j < chars.length; j++) {
            const ch = chars[j]!;
            const chKey = keyMap.get(ch);
            if (!chKey) {
              errors.push(`Unknown flag: -${ch}`);
              continue;
            }
            const chOpt = def[chKey]!;
            if (chOpt.type !== "boolean" && !valueKey) {
              valueKey = chKey;
              valueOpt = chOpt;
              valuePart = chars.slice(j + 1);
              break;
            }
            result[chKey] = true;
          }
          if (valueKey && valueOpt) {
            if (valuePart === "" && valueOpt.type !== "boolean") {
              if (i + 1 >= argv.length) {
                errors.push(`Missing value for -${valueKey}`);
                continue;
              }
              if (!/^-\d+(\.\d+)?$/.test(argv[i + 1]!) && argv[i + 1]!.startsWith("-")) {
                errors.push(`Missing value for -${valueKey}`);
                continue;
              }
              i++;
              valuePart = argv[i]!;
            }
            result[valueKey] = coerce(valuePart, valueOpt.type);
          }
        }
      } else {
        // Unknown grouped flag — report each char
        for (let j = 1; j < arg.length; j++) {
          errors.push(`Unknown flag: -${arg[j]}`);
        }
      }
    } else {
      // Positional — includes negative numbers like -1, -2.5
      (result._ as string[]).push(arg);
    }

    i++;
  }

  for (const [key, opt] of Object.entries(def)) {
    if (opt.required && result[key] === undefined) {
      errors.push(`Missing required: --${key}${opt.alias ? ` (-${opt.alias})` : ""}${opt.description ? ` — ${opt.description}` : ""}`);
    }
  }

  if (errors.length > 0) {
    throw new BunArgsError(`Argument errors:\n${errors.map((e) => `  - ${e}`).join("\n")}`);
  }

  return result as ArgResult<T>;
}
