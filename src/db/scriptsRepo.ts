import { countWords, estimateReadingSeconds } from '@/core/alignment/tokenizer';
import { CreateScriptInput, Script, UpdateScriptInput } from '@/types';
import { generateId, getDatabase } from './database';

interface ScriptRow {
  id: string;
  title: string;
  content: string;
  category: string;
  word_count: number;
  estimated_seconds: number;
  last_word_index: number;
  created_at: number;
  updated_at: number;
}

function mapRow(row: ScriptRow): Script {
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    category: row.category,
    wordCount: row.word_count,
    estimatedSeconds: row.estimated_seconds,
    lastWordIndex: row.last_word_index,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listScripts(options?: {
  search?: string;
  category?: string;
  limit?: number;
}): Promise<Script[]> {
  const db = await getDatabase();
  const clauses: string[] = [];
  const params: (string | number)[] = [];

  if (options?.category && options.category !== 'Todas') {
    clauses.push('category = ?');
    params.push(options.category);
  }

  if (options?.search && options.search.trim()) {
    clauses.push('(title LIKE ? OR content LIKE ? OR category LIKE ?)');
    const like = `%${options.search.trim()}%`;
    params.push(like, like, like);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const limitClause = options?.limit ? `LIMIT ${Math.max(1, options.limit)}` : '';

  const rows = await db.getAllAsync<ScriptRow>(
    `SELECT * FROM scripts ${where} ORDER BY updated_at DESC ${limitClause}`,
    ...params
  );

  return rows.map(mapRow);
}

export async function getScriptById(id: string): Promise<Script | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<ScriptRow>(`SELECT * FROM scripts WHERE id = ?`, id);
  return row ? mapRow(row) : null;
}

export async function createScript(input: CreateScriptInput): Promise<Script> {
  const db = await getDatabase();
  const id = generateId('scr');
  const now = Date.now();
  const title = input.title.trim() || 'Roteiro sem título';
  const content = input.content ?? '';
  const category = input.category?.trim() || 'Geral';
  const wordCount = countWords(content);
  const estimatedSeconds = estimateReadingSeconds(wordCount);

  await db.runAsync(
    `INSERT INTO scripts (id, title, content, category, word_count, estimated_seconds, last_word_index, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)`,
    id,
    title,
    content,
    category,
    wordCount,
    estimatedSeconds,
    now,
    now
  );

  return {
    id,
    title,
    content,
    category,
    wordCount,
    estimatedSeconds,
    lastWordIndex: 0,
    createdAt: now,
    updatedAt: now,
  };
}

export async function updateScript(
  id: string,
  input: UpdateScriptInput
): Promise<Script | null> {
  const existing = await getScriptById(id);
  if (!existing) return null;

  const db = await getDatabase();
  const now = Date.now();
  const title = input.title !== undefined ? input.title.trim() || 'Roteiro sem título' : existing.title;
  const content = input.content !== undefined ? input.content : existing.content;
  const category = input.category !== undefined ? input.category.trim() || 'Geral' : existing.category;
  const lastWordIndex =
    input.lastWordIndex !== undefined ? Math.max(0, input.lastWordIndex) : existing.lastWordIndex;

  const wordCount = countWords(content);
  const estimatedSeconds = estimateReadingSeconds(wordCount);

  await db.runAsync(
    `UPDATE scripts
     SET title = ?, content = ?, category = ?, word_count = ?, estimated_seconds = ?, last_word_index = ?, updated_at = ?
     WHERE id = ?`,
    title,
    content,
    category,
    wordCount,
    estimatedSeconds,
    lastWordIndex,
    now,
    id
  );

  return {
    ...existing,
    title,
    content,
    category,
    wordCount,
    estimatedSeconds,
    lastWordIndex,
    updatedAt: now,
  };
}

export async function duplicateScript(id: string): Promise<Script | null> {
  const source = await getScriptById(id);
  if (!source) return null;
  return createScript({
    title: `${source.title} (Cópia)`,
    content: source.content,
    category: source.category,
  });
}

export async function deleteScript(id: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(`DELETE FROM scripts WHERE id = ?`, id);
}

export async function listScriptCategories(): Promise<string[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ category: string }>(
    `SELECT DISTINCT category FROM scripts ORDER BY category ASC`
  );
  return rows.map((r) => r.category).filter(Boolean);
}
