import { localDb } from './db.ts';
import { createUuid } from './utils.ts';
import type { SyncEntityTable, SyncOperation, SyncQueueEntry } from '../types/domain.ts';

/**
 * Enqueues a local mutation so Supabase stays authoritative once configured and online.
 * Preserves `baseVersion` so server-side newer records cannot be silently overwritten.
 */
export async function enqueueSyncMutation(params: {
  table: SyncEntityTable;
  recordId: string;
  operation: SyncOperation;
  baseVersion: number;
  payload: Record<string, unknown>;
}): Promise<SyncQueueEntry> {
  const now = new Date().toISOString();
  const entry: SyncQueueEntry = {
    id: createUuid(),
    table: params.table,
    recordId: params.recordId,
    operation: params.operation,
    baseVersion: params.baseVersion,
    payload: params.payload,
    status: 'pending',
    retryCount: 0,
    lastError: null,
    createdAt: now,
    updatedAt: now,
  };
  await localDb.syncQueue.put(entry);
  return entry;
}

/**
 * Compares server record version against local baseVersion to prevent silent last-write-wins loss.
 */
export function detectVersionConflict(localBaseVersion: number, serverVersion: number): boolean {
  return serverVersion > localBaseVersion;
}
