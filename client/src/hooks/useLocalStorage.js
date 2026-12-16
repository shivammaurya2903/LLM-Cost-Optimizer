import { useEffect, useState } from 'react';

/**
 * Persists a value in localStorage under a versioned envelope.
 * Corrupt or outdated drafts are ignored rather than crashing the form.
 * @template T
 * @param {string} key
 * @param {T} initialValue
 * @param {(stored: unknown) => T | null} [readStored]
 * @returns {[T, (next: T | ((prev: T) => T)) => void, () => void]}
 */
export function useLocalStorage(key, initialValue, readStored) {
  const [value, setValue] = useState(() => {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return initialValue;
      const parsed = JSON.parse(raw);
      const restored = readStored
        ? readStored(parsed)
        : parsed && parsed.version === 1
          ? parsed.value
          : null;
      return restored ?? initialValue;
    } catch {
      return initialValue;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(
        key,
        JSON.stringify({ version: 1, value, savedAt: new Date().toISOString() }),
      );
    } catch {
      // Storage can be full or disabled; the form keeps working in memory.
    }
  }, [key, value]);

  const clear = () => {
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore
    }
    setValue(initialValue);
  };

  return [value, setValue, clear];
}

let idCounter = 0;

/**
 * Non-security-sensitive UI identifier for workload lines.
 * Uses the platform UUID generator when available, with a deterministic
 * fallback that cannot collide within a session.
 * @returns {string}
 */
export function makeId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  idCounter += 1;
  return `line-${Date.now().toString(36)}-${idCounter}`;
}
