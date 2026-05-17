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

  test("-- end-of-options marker makes all remaining args positionals", () => {
    const args = parseArgs(def, ["--config", "prod", "--", "--verbose", "-p", "8080"]);
    expect(args.config).toBe("prod");
    expect(args.verbose).toBe(false);
    expect(args._).toEqual(["--verbose", "-p", "8080"]);
  });

  test("negative number as positional (-1)", () => {
    const args = parseArgs(def, ["--config", "dev", "-1", "-2.5"]);
    expect(args._).toEqual(["-1", "-2.5"]);
  });

  test("throws on missing value for long flag", () => {
    expect(() => parseArgs(def, ["--port"])).toThrow(BunArgsError);
  });

  test("throws on missing value for short flag", () => {
    const d = { port: { alias: "p", type: "number" as const } };
    expect(() => parseArgs(d, ["-p"])).toThrow(BunArgsError);
  });

  test("grouped booleans -abc", () => {
    const d = { a: { type: "boolean" as const }, b: { type: "boolean" as const }, c: { type: "boolean" as const } };
    const args = parseArgs(d, ["-abc"]);
    expect(args.a).toBe(true);
    expect(args.b).toBe(true);
    expect(args.c).toBe(true);
  });

  test("--verbose false sets flag to false", () => {
    const d = { verbose: { type: "boolean" as const } };
    const args = parseArgs(d, ["--verbose", "false"]);
    expect(args.verbose).toBe(false);
  });

  test("-v false sets flag to false", () => {
    const d = { verbose: { alias: "v", type: "boolean" as const } };
    const args = parseArgs(d, ["-v", "false"]);
    expect(args.verbose).toBe(false);
  });

  test("coerce NaN throws", () => {
    const d = { port: { type: "number" as const } };
    expect(() => parseArgs(d, ["--port", "NaN"])).toThrow(BunArgsError);
  });

  test("coerce Infinity throws", () => {
    const d = { port: { type: "number" as const } };
    expect(() => parseArgs(d, ["--port", "Infinity"])).toThrow(BunArgsError);
  });

  test("coerce empty string for number throws", () => {
    const d = { port: { alias: "p", type: "number" as const } };
    expect(() => parseArgs(d, ["--port", ""])).toThrow(BunArgsError);
  });

  test("-abp8080 (non-boolean in grouped)", () => {
    const d = { a: { type: "boolean" as const }, b: { type: "boolean" as const }, port: { alias: "p", type: "number" as const } };
    const args = parseArgs(d, ["-abp8080"]);
    expect(args.a).toBe(true);
    expect(args.b).toBe(true);
    expect(args.port).toBe(8080);
  });

  test("-abp 8080 (non-boolean at end of grouped)", () => {
    const d = { a: { type: "boolean" as const }, b: { type: "boolean" as const }, port: { alias: "p", type: "number" as const } };
    const args = parseArgs(d, ["-abp", "8080"]);
    expect(args.a).toBe(true);
    expect(args.b).toBe(true);
    expect(args.port).toBe(8080);
  });

  test("unknown short flag produces error", () => {
    const d = { verbose: { alias: "v", type: "boolean" as const } };
    expect(() => parseArgs(d, ["-z"])).toThrow(BunArgsError);
  });

  test("default type (no type specified) returns string", () => {
    const d = { name: { alias: "n" } };
    const args = parseArgs(d, ["--name", "alice"]);
    expect(args.name).toBe("alice");
  });

  test("short flag with string type", () => {
    const d = { name: { alias: "n", type: "string" as const } };
    const args = parseArgs(d, ["-n", "alice"]);
    expect(args.name).toBe("alice");
  });

  test("--verbose 0 sets flag to false", () => {
    const d = { verbose: { type: "boolean" as const } };
    const args = parseArgs(d, ["--verbose", "0"]);
    expect(args.verbose).toBe(false);
  });

  test("-v 0 sets flag to false", () => {
    const d = { verbose: { alias: "v", type: "boolean" as const } };
    const args = parseArgs(d, ["-v", "0"]);
    expect(args.verbose).toBe(false);
  });

  test("--verbose 1 sets flag to true", () => {
    const d = { verbose: { type: "boolean" as const } };
    const args = parseArgs(d, ["--verbose", "1"]);
    expect(args.verbose).toBe(true);
  });
});
