import { LocalVibeMapStore } from './localStore.js';
import { PostgresVibeMapStore } from './postgresStore.js';
import type { VibeMapStore } from '../types.js';

export async function createStore(databaseUrl?: string): Promise<VibeMapStore> {
  if (databaseUrl && databaseUrl.trim().length > 0) {
    const pgStore = new PostgresVibeMapStore(databaseUrl.trim());
    await pgStore.init();
    return pgStore;
  }
  const localStore = new LocalVibeMapStore();
  await localStore.init();
  return localStore;
}
