import { describe, expect, it } from "vitest";

import { makeSaver } from "./listSaver";

interface Call {
  text: string;
  version: string;
  resolve: (version: string) => void;
  reject: (err: unknown) => void;
}

function setup() {
  const calls: Call[] = [];
  const log: string[] = [];
  let stored = "v0";
  const saver = makeSaver({
    version: () => stored,
    save: (text, version) =>
      new Promise((resolve, reject) => {
        calls.push({ text, version, resolve: (v) => resolve({ version: v }), reject });
      }),
    onSaved: (text, version) => {
      stored = version;
      log.push(`saved:${text}:${version}`);
    },
    onFailed: (err) => log.push(`failed:${String(err)}`),
    onBusy: (busy) => log.push(`busy:${busy}`),
  });
  return { saver, calls, log };
}

const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

describe("makeSaver", () => {
  it("saves one push with the current version", async () => {
    const { saver, calls, log } = setup();
    saver.push("a");
    expect(calls).toHaveLength(1);
    expect(calls[0].text).toBe("a");
    expect(calls[0].version).toBe("v0");
    calls[0].resolve("v1");
    await flush();
    expect(calls).toHaveLength(1);
    expect(log).toEqual(["busy:true", "saved:a:v1", "busy:false"]);
  });

  it("sends only the newest of pushes made during a save, with the stored version", async () => {
    const { saver, calls, log } = setup();
    saver.push("a");
    saver.push("b");
    saver.push("c");
    saver.push("d");
    expect(calls).toHaveLength(1);
    calls[0].resolve("v1");
    await flush();
    expect(calls).toHaveLength(2);
    expect(calls[1].text).toBe("d");
    expect(calls[1].version).toBe("v1");
    calls[1].resolve("v2");
    await flush();
    expect(calls).toHaveLength(2);
    expect(log).toEqual(["busy:true", "saved:a:v1", "saved:d:v2", "busy:false"]);
  });

  it("starts a new save after going idle", async () => {
    const { saver, calls, log } = setup();
    saver.push("a");
    calls[0].resolve("v1");
    await flush();
    saver.push("b");
    expect(calls).toHaveLength(2);
    expect(calls[1].version).toBe("v1");
    calls[1].resolve("v2");
    await flush();
    expect(log).toEqual([
      "busy:true",
      "saved:a:v1",
      "busy:false",
      "busy:true",
      "saved:b:v2",
      "busy:false",
    ]);
  });

  it("drops the waiting text on a failure and reports it", async () => {
    const { saver, calls, log } = setup();
    saver.push("a");
    saver.push("b");
    calls[0].reject("boom");
    await flush();
    expect(calls).toHaveLength(1);
    expect(log).toEqual(["busy:true", "failed:boom", "busy:false"]);
  });

  it("ignores every push after a failure", async () => {
    const { saver, calls, log } = setup();
    saver.push("a");
    calls[0].reject("boom");
    await flush();
    saver.push("b");
    saver.push("c");
    await flush();
    expect(calls).toHaveLength(1);
    expect(log).toEqual(["busy:true", "failed:boom", "busy:false"]);
  });
});
