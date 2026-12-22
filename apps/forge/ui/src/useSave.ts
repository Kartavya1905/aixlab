import { useRef, useState } from 'react';
import { call, ReplyError } from './api';

/** Saves once per intent: the same request id is reused until the server answers, so a retry cannot apply twice. */
export function useSave(name: string, onSaved: () => Promise<void>, onConflict: (message: string) => Promise<void>, onFailed?: () => Promise<void>) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const requestId = useRef(crypto.randomUUID());
  const save = async (payload: Record<string, unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await call(name, { requestId: requestId.current, ...payload });
      requestId.current = crypto.randomUUID();
      await onSaved();
    } catch (e) {
      setError((e as Error).message);
      if (e instanceof ReplyError) requestId.current = crypto.randomUUID(); // the server answered: the next try is a new intent
      if (e instanceof ReplyError && e.conflict) await onConflict(e.message); // the form may be rebuilt with the new version, so the panel shows the message too
      else await onFailed?.().catch(() => {}); // the message already explains the failure
    } finally {
      setBusy(false);
    }
  };
  return { save, busy, error, setError };
}
