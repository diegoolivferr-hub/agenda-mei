import { apiRequest, authStorage } from './api';
import type { User } from '@/app/App';

export interface LoginResponse {
  mensagem: string;
  user: User;
  token: string;
}

export interface RegisterData {
  nome: string;
  cnpj: string;
  areaAtuacao: string;
  login: string;
  senha: string;
}

export interface UpdateProfileData {
  nome?: string;
  cnpj?: string;
  areaAtuacao?: string;
  email?: string | null;
  telefone?: string | null;
  endereco?: string | null;
  nomeEmpresa?: string | null;
  fotoPerfil?: string | null;
}

export const authService = {
  async login(login: string, senha: string): Promise<LoginResponse> {
    const res = await apiRequest<LoginResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ login, senha }),
    });

    authStorage.clearLegacyAuthData();
    if (res.token) {
      authStorage.setToken(res.token);
    }

    return res;
  },

  async register(dados: RegisterData): Promise<LoginResponse> {
    const res = await apiRequest<LoginResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(dados),
    });

    authStorage.clearLegacyAuthData();
    if (res.token) {
      authStorage.setToken(res.token);
    }

    return res;
  },

  async getProfile(): Promise<User> {
    return apiRequest<User>('/users/profile');
  },

  async updateProfile(dados: UpdateProfileData): Promise<{ mensagem: string; user: User }> {
    const payload: UpdateProfileData = {
      nome: dados.nome,
      cnpj: dados.cnpj,
      areaAtuacao: dados.areaAtuacao,
      email: dados.email ?? '',
      telefone: dados.telefone ?? '',
      endereco: dados.endereco ?? '',
      nomeEmpresa: dados.nomeEmpresa ?? '',
      fotoPerfil: dados.fotoPerfil ?? null,
    };

    return apiRequest<{ mensagem: string; user: User }>('/users/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  logout(): void {
    authStorage.removeToken();
    authStorage.clearLegacyAuthData();
  },
};
