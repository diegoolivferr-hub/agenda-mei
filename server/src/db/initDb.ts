/**
 * initDb.ts — Script de inicialização idempotente do banco de dados.
 *
 * Lê o schema.sql e executa todos os comandos DDL contra o PostgreSQL configurado.
 * Seguro para execução repetida: usa IF NOT EXISTS em todas as operações.
 *
 * Uso:
 *   npx tsx src/db/initDb.ts           (via devDependency tsx)
 *   npm run db:init                    (atalho npm)
 *
 * Configure DATABASE_URL (ou as variáveis individuais PG*) no .env antes de executar.
 */

import path from 'path';
import fs from 'fs';
import { Pool } from 'pg';
import dotenv from 'dotenv';

// Carrega variáveis de ambiente do .env (se existir)
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

function buildPoolConfig() {
  const databaseUrl = process.env.DATABASE_URL;

  const isProduction = process.env.NODE_ENV === 'production';
  const dbSslEnv = process.env.DB_SSL;
  const shouldUseSsl =
    dbSslEnv === 'true' ||
    isProduction ||
    (databaseUrl?.includes('render.com') ?? false) ||
    (databaseUrl?.includes('sslmode=require') ?? false);
  const explicitlyDisabled = dbSslEnv === 'false';
  const ssl = !explicitlyDisabled && shouldUseSsl ? { rejectUnauthorized: false } : undefined;

  if (databaseUrl) {
    return { connectionString: databaseUrl, ssl, connectionTimeoutMillis: 15000 };
  }

  const host = process.env.DB_HOST ?? 'localhost';
  const port = parseInt(process.env.DB_PORT ?? '5432', 10);
  const database = process.env.DB_NAME ?? process.env.DB_DATABASE ?? 'agenda_mei';
  const user = process.env.DB_USER ?? process.env.DB_USERNAME ?? 'postgres';
  const password = process.env.DB_PASSWORD ?? '';

  return { host, port, database, user, password, ssl, connectionTimeoutMillis: 15000 };
}

async function initDb(): Promise<void> {
  const schemaPath = path.resolve(__dirname, 'schema.sql');

  if (!fs.existsSync(schemaPath)) {
    console.error(`[initDb] ❌ Arquivo não encontrado: ${schemaPath}`);
    process.exit(1);
  }

  const sql = fs.readFileSync(schemaPath, 'utf-8');
  const poolConfig = buildPoolConfig();
  const pool = new Pool(poolConfig);

  console.log('[initDb] 🔌 Conectando ao banco de dados...');

  let client;
  try {
    client = await pool.connect();
    console.log('[initDb] ✅ Conectado.');
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[initDb] ❌ Falha na conexão: ${msg}`);
    await pool.end();
    process.exit(1);
  }

  try {
    console.log('[initDb] 🗄️  Executando schema.sql...');
    await client.query('BEGIN');
    await client.query(sql);
    await client.query('COMMIT');
    console.log('[initDb] ✅ Schema inicializado com sucesso. Nenhum dado existente foi alterado.');
  } catch (err: unknown) {
    await client.query('ROLLBACK').catch(() => undefined);
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[initDb] ❌ Erro ao executar schema: ${msg}`);
    client.release();
    await pool.end();
    process.exit(1);
  }

  client.release();
  await pool.end();
  console.log('[initDb] 🏁 Concluído.');
}

initDb();
