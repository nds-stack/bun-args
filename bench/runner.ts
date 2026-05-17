/* eslint-disable no-console */
import { parseArgs } from "../src/index.ts";

const iterations = 10_000;
const samples = 3;

const def = {
  verbose: { alias: "v", type: "boolean" as const },
  port: { alias: "p", type: "number" as const },
  name: { alias: "n", type: "string" as const },
  config: { type: "string" as const },
};

const groupedDef = { a: { type: "boolean" as const }, b: { type: "boolean" as const }, c: { type: "boolean" as const } };

function bench(fn: () => void): number {
  fn();
  const start = performance.now();
  for (let s = 0; s < samples; s++) fn();
  return Math.round((iterations * samples) / ((performance.now() - start) / 1000));
}

function format(ops: number): string {
  if (ops > 1_000_000) return `${(ops / 1_000_000).toFixed(1)}M ops/s`;
  if (ops > 1_000) return `${(ops / 1_000).toFixed(0)}K ops/s`;
  return `${ops} ops/s`;
}

const results: Array<{ name: string; ops: number }> = [];

// --- Simple flag ---
results.push({
  name: "[baseline] simple flag",
  ops: bench(() => { for (let i = 0; i < iterations; i++) { const a = ["--verbose"]; for (let j = 0; j < a.length; j++) if (a[j] === "--verbose") void 0; } }),
});
results.push({
  name: "parseArgs simple flag",
  ops: bench(() => { for (let i = 0; i < iterations; i++) parseArgs(def, ["--verbose"]); }),
});

// --- With value ---
results.push({
  name: "[baseline] with value",
  ops: bench(() => {
    for (let i = 0; i < iterations; i++) {
      const a = ["--port", "8080"];
      for (let j = 0; j < a.length; j++) if (a[j] === "--port" && j + 1 < a.length) Number(a[j + 1]!);
    }
  }),
});
results.push({
  name: "parseArgs with value",
  ops: bench(() => { for (let i = 0; i < iterations; i++) parseArgs(def, ["--port", "8080"]); }),
});

// --- Positionals ---
results.push({
  name: "[baseline] positionals",
  ops: bench(() => {
    for (let i = 0; i < iterations; i++) {
      const a = ["file1", "file2", "file3"];
      const _: string[] = [];
      for (let j = 0; j < a.length; j++) if (!a[j]!.startsWith("-")) _.push(a[j]!);
    }
  }),
});
results.push({
  name: "parseArgs positionals",
  ops: bench(() => { for (let i = 0; i < iterations; i++) parseArgs(def, ["--config", "x", "file1", "file2", "file3"]); }),
});

// --- Grouped short flags ---
results.push({
  name: "[baseline] grouped short flags",
  ops: bench(() => {
    for (let i = 0; i < iterations; i++) {
      const a = ["-abc"];
      let aa = false, bb = false, cc = false;
      for (let j = 0; j < a.length; j++) {
        const arg = a[j]!;
        if (arg.startsWith("-") && !arg.startsWith("--")) {
          for (let k = 1; k < arg.length; k++) {
            if (arg[k] === "a") aa = true;
            if (arg[k] === "b") bb = true;
            if (arg[k] === "c") cc = true;
          }
        }
      }
      void (aa || bb || cc);
    }
  }),
});
results.push({
  name: "parseArgs grouped short flags",
  ops: bench(() => { for (let i = 0; i < iterations; i++) parseArgs(groupedDef, ["-abc"]); }),
});

// --- Print results ---
const baselineOps = results.find((r) => r.name.startsWith("[baseline]"))!.ops;

console.log("\n--- bun-args Benchmark ---");
console.log(`Bun ${Bun.version}, ${iterations} iterations x ${samples} samples\n`);

const opPad = results.reduce((m, r) => Math.max(m, r.name.length), 0);
const pad = (s: string, n: number) => s.padEnd(n);

console.log(`${pad("Operation", opPad + 2)} | ${pad("Throughput", 14)} | ${pad("Overhead", 10)}`);
console.log(`${"-".repeat(opPad + 2)}-|-${"-".repeat(14)}-|-${"-".repeat(10)}`);

for (const r of results) {
  const opsStr = format(r.ops);
  if (r.name.startsWith("[baseline]")) {
    console.log(`${pad(r.name, opPad + 2)} | ${pad(opsStr, 14)} | ${pad("(baseline)", 10)}`);
  } else {
    const overhead = ((r.ops - baselineOps) / baselineOps * 100).toFixed(1);
    const sign = overhead.startsWith("-") ? "" : "+";
    console.log(`${pad(r.name, opPad + 2)} | ${pad(opsStr, 14)} | ${pad(`${sign}${overhead}%`, 10)}`);
  }
}

console.log("");
