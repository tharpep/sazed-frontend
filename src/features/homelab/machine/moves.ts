import { create } from "zustand";

import { ApiError } from "@/api/client";
import { restartContainer, startContainer } from "@/api/homelab";
import { listed } from "@/features/projects/map/words";

import { bootedSince, isBack, waitingFor, type Box, type MachineData, type Moves, type Power, type Problem, type Problems } from "./model";

const GIVE_UP_MS = 180_000;

interface MovesState {
  moves: Moves;
  problems: Problems;
}

export const useMoves = create<MovesState>(() => ({ moves: {}, problems: {} }));

const without = <T>(all: Record<number, T>, vmid: number): Record<number, T> => {
  const { [vmid]: _, ...rest } = all;
  return rest;
};

export function wasRefused(err: unknown): boolean {
  if (!(err instanceof ApiError) || err.status === 504) return false;
  if (err.status < 500) return true;
  try {
    return !!(JSON.parse(err.message) as { detail?: unknown }).detail;
  } catch {
    return false;
  }
}

function refusal(err: unknown, box: Box, power: Power): Problem {
  const why = err instanceof ApiError && err.status === 403 ? "The server doesn't allow it." : "Proxmox didn't take the request.";
  return { text: `Couldn't ${power} ${box.name}. ${why}`, short: `Couldn't ${power}`, askedAt: null };
}

function late(data: MachineData | null, vmid: number, askedAt: number, now: number, revealed: boolean): Problem {
  const problem = (text: string, short: string): Problem => ({ text, short, askedAt });
  if (!data) return problem("No word from it after 3 minutes.", "No word yet");
  const booted = bootedSince(data, vmid, askedAt, now);
  if (booted === null) return problem("It hasn't come back after 3 minutes.", "Not back yet");
  if (!booted) return problem("It hasn't restarted after 3 minutes.", "Didn't restart");
  const names = waitingFor(data, vmid, now, revealed).map((s) => s.name);
  return problem(`It restarted, but ${listed(names)} ${names.length === 1 ? "hasn't" : "haven't"} passed a check yet.`, "Not back yet");
}

export function settle(was: MovesState, data: MachineData | null, now: number, revealed: boolean): MovesState {
  let { moves, problems } = was;
  for (const [key, move] of Object.entries(was.moves)) {
    const vmid = Number(key);
    const back = !!data && isBack(data, vmid, move.askedAt, now, revealed);
    if (!back && now - move.askedAt <= GIVE_UP_MS) continue;
    moves = without(moves, vmid);
    if (!back) problems = { ...problems, [vmid]: late(data, vmid, move.askedAt, now, revealed) };
  }
  for (const [key, problem] of Object.entries(was.problems)) {
    const vmid = Number(key);
    if (data && problem.askedAt !== null && isBack(data, vmid, problem.askedAt, now, revealed)) problems = without(problems, vmid);
  }
  return { moves, problems };
}

export async function press(box: Box, power: Power): Promise<void> {
  const vmid = box.vmid!;
  if (useMoves.getState().moves[vmid]) return;
  useMoves.setState((was) => ({ moves: { ...was.moves, [vmid]: { askedAt: Date.now(), power } }, problems: without(was.problems, vmid) }));
  try {
    await (power === "start" ? startContainer(vmid) : restartContainer(vmid));
  } catch (err) {
    if (!wasRefused(err)) return;
    useMoves.setState((was) => ({ moves: without(was.moves, vmid), problems: { ...was.problems, [vmid]: refusal(err, box, power) } }));
  }
}

export function forget(vmid: number): void {
  useMoves.setState((was) => ({ problems: without(was.problems, vmid) }));
}

export function forgetRefusals(): void {
  useMoves.setState((was) => ({ problems: Object.fromEntries(Object.entries(was.problems).filter(([, p]) => p.askedAt !== null)) }));
}
