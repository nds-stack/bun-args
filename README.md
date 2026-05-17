# @nds-stack/bun-args

> CLI argument parser for Bun — flags, options, positionals, auto-type, zero deps.

```typescript
import { parseArgs } from "@nds-stack/bun-args";

const args = parseArgs({
  port: { alias: "p", type: "number", default: 3000 },
  verbose: { alias: "v", type: "boolean", default: false },
  config: { type: "string", required: true },
});

// bun run app.js --port 8080 -v --config prod
console.log(args.port);    // 8080 (number)
console.log(args.verbose); // true (boolean)
console.log(args.config);  // "prod"
console.log(args._);      // ["input.txt"]
```

## API

`parseArgs(definition, argv?)`

| Option | Type | Description |
|--------|------|-------------|
| `type` | `string \| number \| boolean` | Auto-coerce value |
| `alias` | `string` | Short flag (e.g., `"p"` for `-p`) |
| `default` | `unknown` | Fallback when not provided |
| `required` | `boolean` | Throw if missing |

### How It Works

`parseArgs()` operates in three phases:

1. **Tokenization** — Iterates over `argv` (defaults to `Bun.argv.slice(2)`) and classifies each token as a long flag (`--port`), short flag (`-p`), grouped short flags (`-abc`), inline value (`-p8080`), end-of-options marker (`--`), or positional. Negative numbers (`-1`, `-2.5`) are treated as positionals, not flags.

2. **Definition Matching** — Each token is matched against the supplied definition object using `findKey()`, which checks both the full key name and its `alias`. Long flags use `--name`, short flags use the alias character. Grouped booleans like `-abc` expand into three separate boolean flags.

3. **Auto-Coercion & Error Aggregation** — Values are coerced via `coerce(value, type)`. Numbers use `Number()` and reject non-finite values. Booleans accept `true`/`false`/`1`/`0` (defaults to `true`). Strings pass through as-is. All errors (missing required, missing value, type failure) are collected into an array and thrown together at the end as a single `BunArgsError`.

### Error Handling

All errors are thrown as `BunArgsError` (a subclass of `Error` with `this.name = "BunArgsError"`).

| Scenario | Example | Error Context |
|----------|---------|---------------|
| Required flag missing | `--config` not provided | `Missing required: --config` |
| Type coercion failure | `--port abc` when `type: "number"` | `Expected a number, got "abc"` |
| Flag expects a value but none follows | `--port` at end of argv | `Missing value for --port` |

Errors are **aggregated** — all validation failures are collected before throwing. The `error.message` contains every error on separate lines:

```text
Argument errors:
  - Missing required: --config
  - Expected a number, got "abc"
```

This means you get a complete report of everything wrong in a single invocation instead of fixing one error at a time.

```typescript
import { parseArgs, BunArgsError } from "@nds-stack/bun-args";

try {
  const args = parseArgs({ port: { type: "number", required: true } }, ["--port", "abc"]);
} catch (e) {
  if (e instanceof BunArgsError) {
    console.error(e.message);
    // Argument errors:
    //   - Expected a number, got "abc"
  }
}
```

### Limitations

- **No subcommands** — Flat parsing only. Consider routing on `args._[0]` manually for subcommand-like behavior.
- **No auto-generated help** — Use the `description` field on options and render your own `--help` handler.
- **No negatable flags** — `--no-*` syntax is not supported. Use `--no-verbose false` or a `--flag/--no-flag` pair manually.
- **Grouped short flags for booleans only** — `-abc` works when `a`, `b`, `c` are all booleans. Non-boolean grouped short flags are parsed as inline values (e.g., `-p8080`).
- **No default value for `required` options** — This is by design: a required option must come from the user, not a fallback.

### Multi-Instance / Cross-Boundary

`parseArgs()` is a **pure function** — it takes a definition and an optional argv array and returns a result with zero side effects. This makes it safe to use in any concurrency scenario:

- **Worker threads** — Call `parseArgs()` inside a `Bun.Worker` with its own argv subset. No shared state between workers.
- **Multiple processes** — Each process calls `parseArgs()` independently. No files, no singletons, no global mutation.
- **Re-entrant calls** — Parsing different argv arrays with the same definition produces independent results. No caching or internal mutable state.

```typescript
// Safe to call from any number of workers or processes simultaneously
const argsA = parseArgs(def, ["--port", "8080"]);
const argsB = parseArgs(def, ["--port", "9090"]);
// argsA and argsB are fully independent
```

### Customization Guide

**Custom type coercion** — Wrap `parseArgs()` to add custom parsing for non-standard types:

```typescript
function parseJsonArgs(def: ArgDefinition, argv?: string[]) {
  const raw = parseArgs(def, argv);
  if (typeof raw.config === "string") {
    try { (raw as any).config = JSON.parse(raw.config); } catch {}
  }
  return raw;
}
```

**Post-processing results** — Transform or validate after parsing:

```typescript
const args = parseArgs({
  source: { type: "string", required: true },
  dest: { type: "string", required: true },
  port: { type: "number", default: 3000 },
});

if (!args.source.startsWith("/")) {
  throw new Error("source must be an absolute path");
}
```

**Composing parsers** — Split definitions across modules and merge results:

```typescript
import { parseArgs } from "@nds-stack/bun-args";

const sharedDef = { verbose: { alias: "v", type: "boolean", default: false } };
const serverDef = { port: { alias: "p", type: "number", default: 3000 } };

const args = { ...parseArgs(sharedDef), ...parseArgs(serverDef) };
```

### Comparison Table

| Feature | `@nds-stack/bun-args` | Manual `process.argv` | `yargs` | `commander` |
|---------|----------------------|-----------------------|---------|-------------|
| Bundle size | ~0.5 KB | 0 | ~120 KB | ~80 KB |
| Zero deps | ✅ | ✅ | ❌ | ❌ |
| TypeScript inference | ✅ Full | ❌ Manual | ❌ Partial | ❌ Partial |
| Auto-type coercion | ✅ | ❌ | ✅ | ✅ |
| Error aggregation | ✅ | ❌ | ✅ | ❌ |
| Subcommands | ❌ | ❌ | ✅ | ✅ |
| Auto-generated help | ❌ | ❌ | ✅ | ✅ |
| Grouped short flags | ✅ Booleans only | ❌ | ✅ | ❌ |
| Negatable flags | ❌ | ❌ | ✅ | ✅ |

### Real-World Example

A file copy CLI with `--source`, `--dest`, `--verbose`, and `--force`:

```typescript
import { parseArgs, BunArgsError } from "@nds-stack/bun-args";

const args = parseArgs({
  source: { alias: "s", type: "string", required: true, description: "Source file path" },
  dest: { alias: "d", type: "string", required: true, description: "Destination file path" },
  verbose: { alias: "v", type: "boolean", default: false, description: "Show verbose output" },
  force: { alias: "f", type: "boolean", default: false, description: "Overwrite existing file" },
  buffer: { type: "number", default: 65536, description: "Buffer size in bytes" },
});

const [src, dst, verbose, force, bufferSize] =
  [args.source, args.dest, args.verbose, args.force, args.buffer];

if (Bun.file(dst).size > 0 && !force) {
  console.error("Destination exists. Use --force to overwrite.");
  process.exit(1);
}

const sourceFile = Bun.file(src);
const destFile = Bun.file(dst);
const reader = sourceFile.stream().getReader();
const writer = destFile.writer();

const total = sourceFile.size;
let written = 0;
let lastLog = 0;

while (true) {
  const { done, value } = await reader.read();
  if (done) break;
  writer.write(value);
  written += value.length;

  if (verbose && Date.now() - lastLog > 500) {
    console.log(`Copied ${Math.round((written / total) * 100)}% (${written}/${total} bytes)`);
    lastLog = Date.now();
  }
}

writer.end();
console.log(`Done: ${dst}`);
```

```bash
# Usage
bun run copy.ts --source input.bin --dest output.bin --verbose --force
bun run copy.ts -s input.bin -d output.bin -vf
```
