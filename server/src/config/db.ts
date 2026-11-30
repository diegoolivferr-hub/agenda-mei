import { Pool, PoolConfig, QueryResult, QueryResultRow } from 'pg';
import { env } from './env';

function shouldUseSsl(): boolean {
  if (env.DB_SSL === 'true') return true;
  if (env.DB_SSL === 'false') return false;

  if (env.IS_PRODUCTION) return true;

  if (
    env.DATABASE_URL &&
    (env.DATABASE_URL.includes('render.com') || env.DATABASE_URL.includes('sslmode=require'))
  ) {
    return true;
  }

  return false;
}

const sslConfig = shouldUseSsl() ? { rejectUnauthorized: false } : undefined;

const poolConfig: PoolConfig = env.DATABASE_URL
  ? {
      connectionString: env.DATABASE_URL,
      ssl: sslConfig,
      connectionTimeoutMillis: 10000,
      idleTimeoutMillis: 30000,
      max: 10,
    }
  : {
      host: env.DB_HOST,
      port: env.DB_PORT,
      database: env.DB_NAME,
      user: env.DB_USER,
      password: env.DB_PASSWORD,
      ssl: sslConfig,
      connectionTimeoutMillis: 10000,
      idleTimeoutMillis: 30000,
      max: 10,
    };

export const pool = new Pool(poolConfig);

pool.on('error', (err) => {
  // Evitar crash inesperado em idle clients
  console.error('[DB] Erro inesperado no cliente de banco de dados:', err.message);
});

/**
 * Executa uma query SQL parametrizada no PostgreSQL
 */
export async function query<T extends QueryResultRow = any>(
  text: string,
  params?: any[]
): Promise<QueryResult<T>> {
  return pool.query<T>(text, params);
}

/**
 * Verifica a conectividade com o banco de dados PostgreSQL
 */
export async function checkDbConnection(): Promise<{ isConnected: boolean; message: string }> {
  try {
    const client = await pool.connect();
    try {
      await client.query('SELECT 1');
      return {
        isConnected: true,
        message: 'Conexão com PostgreSQL ativa e respondendo.',
      };
    } finally {
      client.release();
    }
  } catch (error: any) {
    console.error('[DB] Falha na verificação de conexão:', error?.message || 'erro desconhecido');
    return {
      isConnected: false,
      message: env.IS_PRODUCTION
        ? 'Banco de dados temporariamente indisponível.'
        : `PostgreSQL inacessível: ${error.message || 'Falha de autenticação ou conexão'}. Verifique as credenciais no .env.`,
    };
  }
}
