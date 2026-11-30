/**
 * Camada de comunicação HTTP com a API REST do Agenda-MEI
 */

const rawApiUrl = (import.meta as any).env?.VITE_API_URL || 'http://localhost:3001/api';
export const API_BASE_URL = String(rawApiUrl).replace(/\/+$/, '');

const TOKEN_KEY = 'agendaMeiToken';

type UnauthorizedHandler = (message: string) => void;
let unauthorizedHandler: UnauthorizedHandler | null = null;

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler;
}

export const authStorage = {
  getToken: (): string | null => {
    return localStorage.getItem(TOKEN_KEY);
  },
  setToken: (token: string): void => {
    localStorage.setItem(TOKEN_KEY, token);
  },
  removeToken: (): void => {
    localStorage.removeItem(TOKEN_KEY);
  },
  clearLegacyAuthData: (): void => {
    localStorage.removeItem('agendaMeiUser');
    localStorage.removeItem('agendaMeiPassword');
  },
};

export interface ApiValidationIssue {
  campo?: string;
  mensagem: string;
}

export class ApiError extends Error {
  statusCode: number;
  detalhes?: ApiValidationIssue[];

  constructor(message: string, statusCode: number, detalhes?: ApiValidationIssue[]) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.detalhes = detalhes;
  }
}

export function getApiErrorMessage(
  error: unknown,
  fallback = 'Ocorreu um erro ao processar sua solicitação.'
): string {
  if (error instanceof ApiError) {
    if (Array.isArray(error.detalhes) && error.detalhes.length > 0) {
      return error.detalhes.map((d) => d.mensagem).join(' • ');
    }
    return error.message || fallback;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

/**
 * Formata um Date no formato YYYY-MM-DD usando o fuso horário local (evita deslocamento UTC).
 */
export function formatLocalDateISO(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Utilitário de requisição HTTP com injeção automática de Bearer Token e cabeçalhos
 */
export async function apiRequest<T = any>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const token = authStorage.getToken();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const url = `${API_BASE_URL}${normalizedEndpoint}`;

  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError(
      'Não foi possível conectar ao servidor. Verifique se o back-end está ativo.',
      0
    );
  }

  let data: any = null;
  const contentType = response.headers.get('content-type');
  if (contentType && contentType.includes('application/json')) {
    data = await response.json();
  }

  if (!response.ok) {
    const errorMsg =
      data?.erro ||
      data?.mensagem ||
      `Falha na requisição: ${response.status} ${response.statusText}`;

    const isAuthEndpoint =
      normalizedEndpoint === '/auth/login' || normalizedEndpoint === '/auth/register';

    if (response.status === 401 && !isAuthEndpoint) {
      authStorage.removeToken();
      if (unauthorizedHandler) {
        unauthorizedHandler('Sua sessão expirou ou é inválida. Faça login novamente.');
      }
    }

    throw new ApiError(errorMsg, response.status, data?.detalhes);
  }

  return data as T;
}
