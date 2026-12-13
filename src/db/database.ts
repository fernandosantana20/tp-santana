import * as SQLite from 'expo-sqlite';

const DB_NAME = 'tp_santana.db';

let dbInstance: SQLite.SQLiteDatabase | null = null;
let initPromise: Promise<SQLite.SQLiteDatabase> | null = null;

const SAMPLE_SCRIPTS = [
  {
    id: 'sample-welcome-ptbr',
    title: 'Boas-vindas ao TP SANTANA',
    category: 'Apresentações',
    content: `Olá! Seja muito bem-vindo ao TP SANTANA, o seu teleprompter inteligente.

Diferente de uma rolagem automática comum, este aplicativo acompanha a sua leitura palavra por palavra em tempo real.

Experimente falar mais devagar, acelerar o ritmo ou fazer uma pausa para respirar. Quando você parar de falar, o texto aguarda exatamente onde você parou.

Assim que você retomar a leitura, o teleprompter volta a acompanhar sua voz com suavidade e precisão.

Toque em qualquer palavra para reposicionar a leitura manualmente sempre que precisar. Boas gravações!`,
  },
  {
    id: 'sample-youtube-intro',
    title: 'Abertura de Vídeo para YouTube',
    category: 'YouTube',
    content: `Fala pessoal, tudo bem com vocês? No vídeo de hoje nós vamos mostrar como produzir vídeos muito mais naturais e profissionais usando apenas o smartphone.

Muita gente trava na frente da câmera porque tenta decorar o roteiro inteiro ou fica presa em uma velocidade fixa de leitura.

Com a sincronização inteligente por voz, você mantém o contato visual com a lente, fala no seu próprio ritmo e grava em alta definição sem perder a naturalidade.

Se esse conteúdo te ajudar, já deixa o seu comentário e vamos direto para a prática!`,
  },
];

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (dbInstance) return dbInstance;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const db = await SQLite.openDatabaseAsync(DB_NAME);

    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS scripts (
        id TEXT PRIMARY KEY NOT NULL,
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'Geral',
        word_count INTEGER NOT NULL DEFAULT 0,
        estimated_seconds INTEGER NOT NULL DEFAULT 0,
        last_word_index INTEGER NOT NULL DEFAULT 0,
        is_recorded INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_scripts_updated ON scripts(updated_at DESC);
      CREATE INDEX IF NOT EXISTS idx_scripts_category ON scripts(category);

      CREATE TABLE IF NOT EXISTS recordings (
        id TEXT PRIMARY KEY NOT NULL,
        script_id TEXT,
        script_title TEXT NOT NULL,
        file_uri TEXT NOT NULL,
        duration_ms INTEGER NOT NULL DEFAULT 0,
        resolution TEXT NOT NULL DEFAULT '1080p',
        fps INTEGER NOT NULL DEFAULT 30,
        camera_facing TEXT NOT NULL DEFAULT 'front',
        file_size_bytes INTEGER NOT NULL DEFAULT 0,
        saved_to_gallery INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_recordings_created ON recordings(created_at DESC);

      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );
    `);

    // Safe migration for existing databases created before is_recorded was added
    try {
      await db.execAsync(
        `ALTER TABLE scripts ADD COLUMN is_recorded INTEGER NOT NULL DEFAULT 0;`
      );
    } catch {
      // Column already exists
    }

    // Seed starter scripts only when the database is brand new
    const seededFlag = await db.getFirstAsync<{ value: string }>(
      `SELECT value FROM app_settings WHERE key = 'initial_seed_v1'`
    );
    if (!seededFlag) {
      const now = Date.now();
      for (let i = 0; i < SAMPLE_SCRIPTS.length; i++) {
        const s = SAMPLE_SCRIPTS[i]!;
        const words = s.content.trim().split(/\s+/).filter(Boolean).length;
        const est = Math.max(1, Math.round((words / 135) * 60));
        await db.runAsync(
          `INSERT OR IGNORE INTO scripts (id, title, content, category, word_count, estimated_seconds, last_word_index, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)`,
          s.id,
          s.title,
          s.content,
          s.category,
          words,
          est,
          now - i * 1000,
          now - i * 1000
        );
      }
      await db.runAsync(
        `INSERT OR REPLACE INTO app_settings (key, value) VALUES ('initial_seed_v1', '1')`
      );
    }

    dbInstance = db;
    return db;
  })().catch((err) => {
    initPromise = null;
    throw err;
  });

  return initPromise;
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}
