import type { Challenge } from 'altcha-lib/types';
self.onmessage = async (event: MessageEvent<Challenge>) => {
  try {
    const [{ solveChallenge }, { deriveKey }] = await Promise.all([
      import('altcha-lib'),
      import('altcha-lib/algorithms/web/sha'),
    ]);
    const solution = await solveChallenge({ challenge: event.data, deriveKey, timeout: 25_000 });
    self.postMessage(solution ? { challenge: event.data, solution } : null);
  } catch {
    self.postMessage(null);
  }
};
