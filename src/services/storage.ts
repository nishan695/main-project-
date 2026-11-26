import type { AuthSession, DatabaseSchema } from '../types/domain';
import { createSeedDatabase } from './seedData';

const DB_KEY = 'skillshikshya_connect_db_v1';
const SESSION_KEY = 'skillshikshya_connect_session_v1';

// In-memory fallback for environments without window.localStorage
let memoryDb: string | null = null;
let memorySession: string | null = null;

function getStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore restricted storage errors
  }
  return null;
}

export const storageAdapter = {
  loadDatabase(): DatabaseSchema {
    const ls = getStorage();
    const raw = ls ? ls.getItem(DB_KEY) : memoryDb;
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as DatabaseSchema;
        if (parsed && parsed.version === 1 && Array.isArray(parsed.users)) {
          return parsed;
        }
      } catch {
        // Corrupted JSON falls back to fresh seed
      }
    }
    const seed = createSeedDatabase();
    this.saveDatabase(seed);
    return seed;
  },

  saveDatabase(db: DatabaseSchema): void {
    const serialized = JSON.stringify(db);
    const ls = getStorage();
    if (ls) {
      ls.setItem(DB_KEY, serialized);
    } else {
      memoryDb = serialized;
    }
  },

  resetDatabase(): DatabaseSchema {
    const seed = createSeedDatabase();
    this.saveDatabase(seed);
    return seed;
  },

  loadSession(): AuthSession | null {
    const ls = getStorage();
    const raw = ls ? ls.getItem(SESSION_KEY) : memorySession;
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as AuthSession;
      if (parsed && parsed.userId && parsed.role) {
        return parsed;
      }
    } catch {
      // Ignore invalid session JSON
    }
    return null;
  },

  saveSession(session: AuthSession): void {
    const serialized = JSON.stringify(session);
    const ls = getStorage();
    if (ls) {
      ls.setItem(SESSION_KEY, serialized);
    } else {
      memorySession = serialized;
    }
  },

  clearSession(): void {
    const ls = getStorage();
    if (ls) {
      ls.removeItem(SESSION_KEY);
    } else {
      memorySession = null;
    }
  },
};

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`;
}
