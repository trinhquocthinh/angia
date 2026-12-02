import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  RegistrationProofSession,
  type ProofStatus,
} from '@src/shared/registrationProof/RegistrationProofSession';
import type { SubmitRegistration } from '../application/ports';

export function useProtectedRegistration(submit: SubmitRegistration) {
  const [status, setStatus] = useState<ProofStatus>('loading');
  const active = useRef(false);
  const session = useMemo(() => new RegistrationProofSession(setStatus), []);
  useEffect(() => {
    active.current = true;
    void session.start();
    return () => {
      active.current = false;
      session.dispose();
    };
  }, [session]);
  const send = useCallback<SubmitRegistration>(
    async (body) => {
      const registrationProof = session.take();
      if (!registrationProof) return { ok: false, code: 'ERR_FORBIDDEN' };
      try {
        return await submit({
          ...body,
          registrationProof: {
            challenge: registrationProof.challenge,
            solution: {
              counter: registrationProof.solution.counter,
              derivedKey: registrationProof.solution.derivedKey,
            },
          },
        });
      } finally {
        if (active.current) void session.start();
      }
    },
    [session, submit],
  );
  return { send, ready: status === 'ready', failed: status === 'error', retry: () => void session.start() };
}
