import { describe, test, expect } from "bun:test";
import { parseArgs, BunArgsError } from "../src/index.ts";

const def = {
  port: { alias: "p", type: "number" as const, default: 3000 },
  verbose: { alias: "v", type: "boolean" as const, default: false },
  name: { alias: "n", type: "string" as const },
  config: { type: "string" as const, required: true },
};

describe("parseArgs", () => {
  test("parses long options", () => {
    const args = parseArgs(def, ["--port", "8080", "--verbose", "--config", "prod"]);
    expect(args.port).toBe(8080);
    expect(args.verbose).toBe(true);
    expect(args.config).toBe("prod");
  });

  test("parses short options", () => {
    const args = parseArgs(def, ["-p", "3000", "-v", "--config", "dev"]);
    expect(args.port).toBe(3000);
    expect(args.verbose).toBe(true);
  });

  test("uses defaults", () => {
    const args = parseArgs(def, ["--config", "prod"]);
    expect(args.port).toBe(3000);
    expect(args.verbose).toBe(false);
  });

  test("parses --key=value syntax", () => {
    const args = parseArgs(def, ["--port=9000", "--config=staging"]);
    expect(args.port).toBe(9000);
  });

  test("collects positionals", () => {
    const args = parseArgs(def, ["--config", "dev", "input.txt", "output.txt"]);
    expect(args._).toEqual(["input.txt", "output.txt"]);
  });

  test("throws on missing required", () => {
    expect(() => parseArgs(def, ["--port", "3000"])).toThrow(BunArgsError);
  });

  test("coerces numbers", () => {
    const args = parseArgs(def, ["--config", "x", "--port", "42"]);
    expect(args.port).toBe(42);
  });

  test("handles unknown args gracefully", () => {
    const args = parseArgs(def, ["--unknown", "value", "--config", "test"]);
    expect(args.config).toBe("test");
  });

  test("short flag with inline value (-p8080)", () => {
    const args = parseArgs(def, ["-p8080", "--config", "dev"]);
    expect(args.port).toBe(8080);
  });

  test("grouped boolean flags (-v = verbose)", () => {
    const args = parseArgs(def, ["-v", "--config", "x"]);
    expect(args.verbose).toBe(true);
  });

  test("positional with no options", () => {
    const args = parseArgs({}, ["file1", "file2"]);
    expect(args._).toEqual(["file1", "file2"]);
  });

  test("no args returns defaults", () => {
    const args = parseArgs({ port: { type: "number" as const, default: 8080 } });
    expect(args.port).toBe(8080);
    expect(args._).toEqual([]);
  });
});
