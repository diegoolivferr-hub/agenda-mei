import app from './app';
import { env } from './config/env';
import { checkDbConnection } from './config/db';

const HOST = '0.0.0.0';

const server = app.listen(env.PORT, HOST, async () => {
  console.log('====================================================');
  console.log(`🚀 Agenda-MEI Back-End rodando em: http://${HOST}:${env.PORT} (${env.NODE_ENV})`);
  console.log(`📡 CORS permitido para: ${env.CORS_ORIGINS.join(', ')}`);
  console.log(`🩺 Health check disponível em: /api/health`);
  console.log('====================================================');

  // Verificar status inicial do PostgreSQL
  const dbStatus = await checkDbConnection();
  if (dbStatus.isConnected) {
    console.log('✅ Banco de dados: PostgreSQL conectado com sucesso!');
  } else {
    console.log('⚠️  Banco de dados: PostgreSQL desconectado ou aguardando configuração.');
    console.log(`ℹ️  Status: ${dbStatus.message}`);
    if (!env.IS_PRODUCTION) {
      console.log('💡 Dica: Configure o arquivo .env e execute "npm run db:init" dentro de server/.');
    }
  }
  console.log('====================================================');
});

// Tratamento de finalização graciosa
const gracefulShutdown = () => {
  console.log('\n[Servidor] Encerrando servidor HTTP...');
  server.close(() => {
    console.log('[Servidor] Servidor HTTP encerrado com segurança.');
    process.exit(0);
  });
};

process.on('SIGTERM', gracefulShutdown);
process.on('SIGINT', gracefulShutdown);
