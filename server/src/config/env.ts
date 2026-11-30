import dotenv from 'dotenv';
import path from 'path';

// Carregar variáveis de ambiente do arquivo .env em desenvolvimento/local (prioriza server/.env ou raiz/.env)
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const NODE_ENV = process.env.NODE_ENV || 'development';
const isProduction = NODE_ENV === 'production';

function validateProductionEnv(): void {
  if (!isProduction) return;

  const missing: string[] = [];

  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.trim() === '') {
    missing.push('JWT_SECRET');
  }

  if (!process.env.CORS_ORIGIN || process.env.CORS_ORIGIN.trim() === '') {
    missing.push('CORS_ORIGIN');
  }

  const hasDatabaseUrl = Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim() !== '');
  const hasDbParams = Boolean(
    process.env.DB_HOST &&
      process.env.DB_NAME &&
      process.env.DB_USER &&
      process.env.DB_PASSWORD
  );

  if (!hasDatabaseUrl && !hasDbParams) {
    missing.push('DATABASE_URL (ou DB_HOST, DB_NAME, DB_USER e DB_PASSWORD)');
  }

  if (missing.length > 0) {
    throw new Error(
      `[ENV] Configuração de produção incompleta. Defina as seguintes variáveis de ambiente obrigatórias: ${missing.join(', ')}.`
    );
  }
}

validateProductionEnv();

export function parseCorsOrigins(rawOrigin: string): string[] {
  return rawOrigin
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

const rawCorsOrigin = process.env.CORS_ORIGIN || 'http://localhost:5173';

export const env = {
  PORT: process.env.PORT ? parseInt(process.env.PORT, 10) : 3001,
  NODE_ENV,
  IS_PRODUCTION: isProduction,
  CORS_ORIGIN: rawCorsOrigin,
  CORS_ORIGINS: parseCorsOrigins(rawCorsOrigin),

  // Banco de Dados
  DATABASE_URL: process.env.DATABASE_URL,
  DB_SSL: process.env.DB_SSL,
  DB_HOST: process.env.DB_HOST || 'localhost',
  DB_PORT: process.env.DB_PORT ? parseInt(process.env.DB_PORT, 10) : 5432,
  DB_NAME: process.env.DB_NAME || 'agenda_mei',
  DB_USER: process.env.DB_USER || 'postgres',
  DB_PASSWORD: process.env.DB_PASSWORD || '',

  // Autenticação (em produção o fallback nunca é utilizado devido à validação acima)
  JWT_SECRET: process.env.JWT_SECRET || 'agenda_mei_dev_secret_local_only',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  SALT_ROUNDS: process.env.SALT_ROUNDS ? parseInt(process.env.SALT_ROUNDS, 10) : 10,
};
