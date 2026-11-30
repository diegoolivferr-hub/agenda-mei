import { Request, Response } from 'express';
import { checkDbConnection } from '../config/db';
import { env } from '../config/env';

export async function getHealth(req: Request, res: Response): Promise<void> {
  const dbStatus = await checkDbConnection();

  const responsePayload = {
    status: 'ok',
    api: 'Agenda-MEI REST API',
    environment: env.NODE_ENV,
    uptime: `${Math.floor(process.uptime())}s`,
    timestamp: new Date().toISOString(),
    database: {
      connected: dbStatus.isConnected,
      status: dbStatus.isConnected ? 'online' : 'indisponivel',
      mensagem: dbStatus.isConnected
        ? 'Banco de dados conectado e respondendo.'
        : env.IS_PRODUCTION
        ? 'Banco de dados indisponível no momento.'
        : dbStatus.message,
    },
  };

  // Retorna 200 quando a API e o banco estão operacionais; 503 se o banco estiver indisponível
  res.status(dbStatus.isConnected ? 200 : 503).json(responsePayload);
}
