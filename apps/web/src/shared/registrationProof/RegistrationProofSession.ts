import type { RegistrationProof, RegistrationProofChallenge } from '@angia/contracts';
export type ProofStatus = 'loading' | 'ready' | 'error';

const SOLVE_TIMEOUT_MS = 30_000;
const REFRESH_LEAD_MS = 20_000;
const MIN_REFRESH_TTL_MS = 2_000;
const MAX_SILENT_REFRESHES = 3;

const isDocumentHidden = () => typeof document !== 'undefined' && document.hidden;

export class RegistrationProofSession {
  private worker: Worker | null = null;
  private controller: AbortController | null = null;
  private solveTimer: ReturnType<typeof setTimeout> | undefined;
  private refreshTimer: ReturnType<typeof setTimeout> | undefined;
  private expiryTimer: ReturnType<typeof setTimeout> | undefined;
  private visibilityHandler: (() => void) | null = null;
  private proof: RegistrationProof | null = null;
  private expiresAt = 0;
  private generation = 0;
  private attempt = 0;
  private silentRefreshes = 0;
  private refreshDeferred = false;
  private loading = false;
  private status: ProofStatus = 'loading';
  constructor(private readonly changed: (status: ProofStatus) => void) {}

  async start() {
    this.dispose();
    const generation = this.generation;
    this.emit('loading', true);
    await this.load(generation);
  }

  take() {
    if (!this.proof || this.expiresAt <= Date.now()) return null;
    const proof = this.proof;
    this.dispose();
    this.emit('loading', true);
    return proof;
  }

  dispose() {
    this.generation++;
    this.proof = null;
    this.expiresAt = 0;
    this.silentRefreshes = 0;
    this.refreshDeferred = false;
    this.detachVisibility();
    this.clearLifecycleTimers();
    this.stopAttempt();
  }

  private async load(generation: number) {
    if (generation !== this.generation) return;
    this.stopAttempt();
    const attempt = ++this.attempt;
    this.loading = true;
    this.controller = new AbortController();
    this.solveTimer = setTimeout(() => this.failAttempt(generation, attempt), SOLVE_TIMEOUT_MS);
    try {
      const response = await fetch('/api/auth/register-challenge', {
        cache: 'no-store',
        credentials: 'same-origin',
        signal: this.controller.signal,
      });
      if (!response.ok) throw new Error('challenge');
      const challenge = (await response.json()) as RegistrationProofChallenge;
      if (generation !== this.generation || attempt !== this.attempt) return;
      const expiresAt = (challenge.parameters.expiresAt ?? 0) * 1000;
      if (
        challenge.parameters.algorithm !== 'SHA-256' ||
        !challenge.signature ||
        !Number.isFinite(expiresAt) ||
        expiresAt <= Date.now()
      ) {
        throw new Error('challenge');
      }
      this.worker = new Worker(new URL('./registrationProof.worker.ts', import.meta.url), { type: 'module' });
      this.worker.onerror = () => this.failAttempt(generation, attempt);
      this.worker.onmessage = (event: MessageEvent<RegistrationProof | null>) =>
        this.onSolved(generation, attempt, expiresAt, event.data);
      this.worker.postMessage(challenge);
    } catch {
      this.failAttempt(generation, attempt);
    }
  }

  private onSolved(generation: number, attempt: number, expiresAt: number, data: RegistrationProof | null) {
    if (generation !== this.generation || attempt !== this.attempt) return;
    if (!data || expiresAt <= Date.now()) return this.failAttempt(generation, attempt);
    this.stopAttempt();
    this.proof = data;
    this.expiresAt = expiresAt;
    this.scheduleLifecycle(generation, expiresAt);
    this.emit('ready');
  }

  private scheduleLifecycle(generation: number, expiresAt: number) {
    this.clearLifecycleTimers();
    const ttlMs = Math.max(0, expiresAt - Date.now());
    if (ttlMs >= MIN_REFRESH_TTL_MS && this.silentRefreshes < MAX_SILENT_REFRESHES) {
      const leadMs = Math.min(REFRESH_LEAD_MS, Math.floor(ttlMs / 2));
      this.refreshTimer = setTimeout(
        () => void this.triggerSilentRefresh(generation),
        Math.max(0, ttlMs - leadMs),
      );
    }
    this.expiryTimer = setTimeout(() => this.onExpire(generation, expiresAt), ttlMs);
  }

  private async triggerSilentRefresh(generation: number) {
    if (generation !== this.generation || this.silentRefreshes >= MAX_SILENT_REFRESHES) return;
    if (isDocumentHidden()) {
      this.refreshDeferred = true;
      this.attachVisibility(generation);
      return;
    }
    this.refreshDeferred = false;
    this.detachVisibility();
    this.silentRefreshes += 1;
    await this.load(generation);
  }

  private attachVisibility(generation: number) {
    if (typeof document === 'undefined') return;
    this.detachVisibility();
    this.visibilityHandler = () => this.onVisibilityChange(generation);
    document.addEventListener('visibilitychange', this.visibilityHandler);
  }

  private detachVisibility() {
    if (!this.visibilityHandler || typeof document === 'undefined') {
      this.visibilityHandler = null;
      return;
    }
    document.removeEventListener('visibilitychange', this.visibilityHandler);
    this.visibilityHandler = null;
  }

  private onVisibilityChange(generation: number) {
    if (generation !== this.generation || isDocumentHidden() || !this.refreshDeferred) return;
    this.refreshDeferred = false;
    this.detachVisibility();
    if (this.silentRefreshes >= MAX_SILENT_REFRESHES) return this.fail(generation);
    this.silentRefreshes += 1;
    void this.load(generation);
  }

  private onExpire(generation: number, expiresAt: number) {
    if (generation !== this.generation || this.expiresAt !== expiresAt) return;
    this.proof = null;
    this.expiresAt = 0;
    if (this.loading) return this.emit('loading');
    if (this.refreshDeferred && isDocumentHidden() && this.silentRefreshes < MAX_SILENT_REFRESHES) {
      return this.emit('loading');
    }
    this.fail(generation);
  }

  private failAttempt(generation: number, attempt: number) {
    if (generation !== this.generation || attempt !== this.attempt) return;
    this.stopAttempt();
    if (this.proof !== null && this.expiresAt > Date.now()) return;
    this.fail(generation);
  }

  private stopAttempt() {
    this.attempt++;
    this.loading = false;
    clearTimeout(this.solveTimer);
    this.solveTimer = undefined;
    this.controller?.abort();
    this.controller = null;
    this.worker?.terminate();
    this.worker = null;
  }

  private clearLifecycleTimers() {
    clearTimeout(this.refreshTimer);
    clearTimeout(this.expiryTimer);
    this.refreshTimer = undefined;
    this.expiryTimer = undefined;
  }

  private fail(generation: number) {
    if (generation !== this.generation) return;
    this.dispose();
    this.emit('error', true);
  }

  private emit(next: ProofStatus, force = false) {
    if (!force && this.status === next) return;
    this.status = next;
    this.changed(next);
  }
}
