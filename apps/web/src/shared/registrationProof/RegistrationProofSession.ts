import type { RegistrationProof, RegistrationProofChallenge } from '@angia/contracts';
export type ProofStatus = 'loading' | 'ready' | 'error';

export class RegistrationProofSession {
  private worker: Worker | null = null;
  private controller: AbortController | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private proof: RegistrationProof | null = null;
  private expiresAt = 0;
  private generation = 0;
  constructor(private readonly changed: (status: ProofStatus) => void) {}

  async start() {
    this.dispose();
    const generation = this.generation;
    this.changed('loading');
    this.controller = new AbortController();
    this.timer = setTimeout(() => this.fail(generation), 30_000);
    try {
      const response = await fetch('/api/auth/register-challenge', {
        cache: 'no-store',
        credentials: 'same-origin',
        signal: this.controller.signal,
      });
      if (!response.ok) throw new Error('challenge');
      const challenge = (await response.json()) as RegistrationProofChallenge;
      if (generation !== this.generation) return;
      this.expiresAt = (challenge.parameters.expiresAt ?? 0) * 1000;
      if (
        challenge.parameters.algorithm !== 'SHA-256' ||
        !challenge.signature ||
        !Number.isFinite(this.expiresAt) ||
        this.expiresAt <= Date.now()
      )
        throw new Error('challenge');
      this.worker = new Worker(new URL('./registrationProof.worker.ts', import.meta.url), { type: 'module' });
      this.worker.onerror = () => this.fail(generation);
      this.worker.onmessage = (event: MessageEvent<RegistrationProof | null>) => {
        if (generation !== this.generation) return;
        if (!event.data || this.expiresAt <= Date.now()) return this.fail(generation);
        const solvedGeneration = ++this.generation;
        this.proof = event.data;
        this.stop();
        this.timer = setTimeout(() => this.fail(solvedGeneration), this.expiresAt - Date.now());
        this.changed('ready');
      };
      this.worker.postMessage(challenge);
    } catch {
      this.fail(generation);
    }
  }

  take() {
    if (!this.proof || this.expiresAt <= Date.now()) return null;
    const proof = this.proof;
    this.proof = null;
    this.changed('loading');
    return proof;
  }

  dispose() {
    this.generation++;
    this.proof = null;
    this.stop();
  }

  private stop() {
    clearTimeout(this.timer);
    this.controller?.abort();
    this.controller = null;
    this.worker?.terminate();
    this.worker = null;
  }

  private fail(generation: number) {
    if (generation !== this.generation) return;
    this.dispose();
    this.changed('error');
  }
}
