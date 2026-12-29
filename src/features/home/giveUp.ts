const GIVE_UP_MS = 10_000;

export function giveUp<T>(request: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("no answer")), GIVE_UP_MS);
    request.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}
