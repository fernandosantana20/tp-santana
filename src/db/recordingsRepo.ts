import * as FileSystem from 'expo-file-system';
import { CameraFacing, Recording, VideoFps, VideoQuality } from '@/types';
import { generateId, getDatabase } from './database';

interface RecordingRow {
  id: string;
  script_id: string | null;
  script_title: string;
  file_uri: string;
  duration_ms: number;
  resolution: string;
  fps: number;
  camera_facing: string;
  file_size_bytes: number;
  saved_to_gallery: number;
  created_at: number;
}

function mapRow(row: RecordingRow): Recording {
  return {
    id: row.id,
    scriptId: row.script_id,
    scriptTitle: row.script_title,
    fileUri: row.file_uri,
    durationMs: row.duration_ms,
    resolution: (row.resolution as VideoQuality) || '1080p',
    fps: (row.fps as VideoFps) || 30,
    cameraFacing: (row.camera_facing as CameraFacing) || 'front',
    fileSizeBytes: row.file_size_bytes,
    savedToGallery: row.saved_to_gallery === 1,
    createdAt: row.created_at,
  };
}

export interface CreateRecordingInput {
  scriptId: string | null;
  scriptTitle: string;
  fileUri: string;
  durationMs: number;
  resolution: VideoQuality;
  fps: VideoFps;
  cameraFacing: CameraFacing;
}

export async function listRecordings(): Promise<Recording[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<RecordingRow>(
    `SELECT * FROM recordings ORDER BY created_at DESC`
  );
  return rows.map(mapRow);
}

export async function getRecordingById(id: string): Promise<Recording | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<RecordingRow>(
    `SELECT * FROM recordings WHERE id = ?`,
    id
  );
  return row ? mapRow(row) : null;
}

export async function createRecording(input: CreateRecordingInput): Promise<Recording> {
  const db = await getDatabase();
  const id = generateId('rec');
  const now = Date.now();

  // Move video out of temporary cache into persistent app documents directory
  let finalUri = input.fileUri;
  let fileSizeBytes = 0;

  try {
    const recordingsDir = `${FileSystem.documentDirectory}recordings/`;
    await FileSystem.makeDirectoryAsync(recordingsDir, { intermediates: true });
    const rawExt = input.fileUri.split('.').pop()?.split('?')[0] || 'mp4';
    const ext = rawExt.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8).toLowerCase() || 'mp4';
    const targetUri = `${recordingsDir}${id}.${ext}`;
    await FileSystem.moveAsync({ from: input.fileUri, to: targetUri });
    finalUri = targetUri;
  } catch {
    // Keep original URI if move fails (e.g. already persistent)
  }

  try {
    const info = await FileSystem.getInfoAsync(finalUri);
    if (info.exists && 'size' in info && typeof info.size === 'number') {
      fileSizeBytes = info.size;
    }
  } catch {
    fileSizeBytes = 0;
  }

  await db.runAsync(
    `INSERT INTO recordings (id, script_id, script_title, file_uri, duration_ms, resolution, fps, camera_facing, file_size_bytes, saved_to_gallery, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
    id,
    input.scriptId,
    input.scriptTitle,
    finalUri,
    Math.max(0, Math.round(input.durationMs)),
    input.resolution,
    input.fps,
    input.cameraFacing,
    fileSizeBytes,
    now
  );

  return {
    id,
    scriptId: input.scriptId,
    scriptTitle: input.scriptTitle,
    fileUri: finalUri,
    durationMs: Math.max(0, Math.round(input.durationMs)),
    resolution: input.resolution,
    fps: input.fps,
    cameraFacing: input.cameraFacing,
    fileSizeBytes,
    savedToGallery: false,
    createdAt: now,
  };
}

export async function markRecordingSavedToGallery(id: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(`UPDATE recordings SET saved_to_gallery = 1 WHERE id = ?`, id);
}

export async function deleteRecording(id: string): Promise<void> {
  const rec = await getRecordingById(id);
  const db = await getDatabase();
  await db.runAsync(`DELETE FROM recordings WHERE id = ?`, id);

  if (rec?.fileUri) {
    try {
      await FileSystem.deleteAsync(rec.fileUri, { idempotent: true });
    } catch {
      // Ignore file removal failure
    }
  }
}

export function formatFileSize(bytes: number): string {
  if (bytes <= 0) return '—';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
