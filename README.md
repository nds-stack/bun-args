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

## Limitations
- No subcommands (flat parsing only)
- No `--no-*` negation for booleans
- No default value for `required` options (by design)
