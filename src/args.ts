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
    case "boolean":
      return value === "true" || value === "1" || value === "" ? true : value === "false" || value === "0" ? false : true;
    case "number": {
      const n = Number(value);
      if (!Number.isFinite(n)) throw new BunArgsError(`Expected a number, got "${value}"`);
      return n;
    }
    default: return value;
  }
}

function findKey(def: ArgDefinition, name: string): string | null {
  if (def[name]) return name;
  for (const [key, opt] of Object.entries(def)) {
    if (opt.alias === name) return key;
  }
  return null;
}

export function parseArgs<T extends ArgDefinition>(def: T, argv = Bun.argv.slice(2)): ArgResult<T> {
  const result: Record<string, unknown> = { _: [] };
  const errors: string[] = [];

  for (const [key, opt] of Object.entries(def)) {
    if (opt.default !== undefined) result[key] = opt.default;
  }

  let i = 0;
  while (i < argv.length) {
    const arg = argv[i]!;

    if (arg.startsWith("--")) {
      const eqIdx = arg.indexOf("=");
      const name = eqIdx >= 0 ? arg.slice(2, eqIdx) : arg.slice(2);
      const key = findKey(def, name);

      if (key) {
        const opt = def[key]!;
        let value: string;
        if (eqIdx >= 0) {
          value = arg.slice(eqIdx + 1);
        } else if (opt.type === "boolean") {
          value = "true";
        } else {
          i++;
          value = argv[i] ?? "";
        }
        result[key] = coerce(value, opt.type);
      }
    } else if (arg.startsWith("-") && arg.length === 2) {
      // Single short flag: -v
      const key = findKey(def, arg[1]!);
      if (key) {
        const opt = def[key]!;
        if (opt.type === "boolean") {
          result[key] = true;
        } else {
          i++;
          result[key] = coerce(argv[i] ?? "", opt.type);
        }
      }
    } else if (arg.startsWith("-") && arg.length > 2) {
      // Grouped short flags: -abc or -p8080
      // Try parsing as -<flag><value> first (e.g., -p8080)
      const firstKey = findKey(def, arg[1]!);
      if (firstKey && def[firstKey]!.type !== "boolean") {
        // -p8080 → flag="p", value="8080"
        result[firstKey] = coerce(arg.slice(2), def[firstKey]!.type);
      } else {
        // Grouped booleans: -abc → -a -b -c
        for (let j = 1; j < arg.length; j++) {
          const subKey = findKey(def, arg[j]!);
          if (subKey) result[subKey] = true;
        }
      }
    } else {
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
