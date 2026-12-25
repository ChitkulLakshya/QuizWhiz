import { useEffect, useState } from 'react';
import { getDocFromServer, serverTimestamp, updateDoc, type DocumentReference, type Timestamp } from 'firebase/firestore';

/** serverTime - deviceTime, in milliseconds. */
let offsetMs = 0;
let measured = false;

/**
 * Measure how far this device's clock is from the server's by writing a server
 * timestamp to a document the user owns and reading it back.
 */
export async function syncClock(ref: DocumentReference): Promise<void> {
  if (measured) return;
  try {
    const before = Date.now();
    await updateDoc(ref, { pingAt: serverTimestamp() });
    const after = Date.now();
    const pingAt = (await getDocFromServer(ref)).data()?.pingAt as Timestamp | undefined;
    if (!pingAt) return;
    offsetMs = pingAt.toMillis() - (before + after) / 2;
    measured = true;
  } catch (error) {
    console.warn('Clock sync failed; using device time', error);
  }
}

export const serverNow = () => Date.now() + offsetMs;

export interface QuestionClock {
  /** Milliseconds until answers unlock; 0 once open. */
  leadLeft: number;
  /** Milliseconds left to answer. */
  timeLeft: number;
}

/** Ticks while a question is open. `startedAtMs` is server time. */
export function useQuestionClock(
  startedAtMs: number | null,
  leadMs: number,
  timeLimitSec: number,
  running: boolean,
): QuestionClock {
  const compute = (): QuestionClock => {
    if (startedAtMs === null) return { leadLeft: leadMs, timeLeft: timeLimitSec * 1000 };
    const elapsed = serverNow() - startedAtMs;
    return {
      leadLeft: Math.min(leadMs, Math.max(0, leadMs - elapsed)),
      timeLeft: Math.min(timeLimitSec * 1000, Math.max(0, leadMs + timeLimitSec * 1000 - elapsed)),
    };
  };
  const [clock, setClock] = useState(compute);
  useEffect(() => {
    setClock(compute());
    if (!running || startedAtMs === null) return;
    const id = setInterval(() => setClock(compute()), 100);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startedAtMs, leadMs, timeLimitSec, running]);
  return clock;
}
