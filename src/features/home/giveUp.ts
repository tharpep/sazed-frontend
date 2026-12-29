import { ApiError } from "@/api/client";

const GIVE_UP_MS = 10_000;
const PROXY_GOT_NO_ANSWER = [502, 503, 504];

export const wasRefused = (err: unknown) => err instanceof ApiError && !PROXY_GOT_NO_ANSWER.includes(err.status);

export function giveUp<T>(request: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("no answer")), GIVE_UP_MS);
    request.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}
