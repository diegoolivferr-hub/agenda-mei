import { useState, useEffect } from 'react';
import Login from '@/app/components/Login';
import Cadastro from '@/app/components/Cadastro';
import Dashboard from '@/app/components/Dashboard';
import {
  authStorage,
  setUnauthorizedHandler,
  getApiErrorMessage,
} from '@/app/services/api';
import { authService } from '@/app/services/authService';

export interface User {
  id: string;
  nome: string;
  cnpj: string;
  areaAtuacao: string;
  login: string;
  email?: string | null;
  telefone?: string | null;
  endereco?: string | null;
  fotoPerfil?: string | null;
  nomeEmpresa?: string | null;
}

export default function App() {
  const [currentView, setCurrentView] = useState<'login' | 'cadastro' | 'dashboard'>('login');
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isRestoringSession, setIsRestoringSession] = useState<boolean>(
    () => Boolean(authStorage.getToken())
  );
  const [sessionMessage, setSessionMessage] = useState<string>('');

  useEffect(() => {
    authStorage.clearLegacyAuthData();

    setUnauthorizedHandler((message) => {
      setCurrentUser(null);
      setCurrentView('login');
      setSessionMessage(message);
    });

    const token = authStorage.getToken();
    if (!token) {
      setIsRestoringSession(false);
      return () => setUnauthorizedHandler(null);
    }

    let cancelled = false;

    authService
      .getProfile()
      .then((user) => {
        if (!cancelled) {
          setCurrentUser(user);
          setCurrentView('dashboard');
          setSessionMessage('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          authStorage.removeToken();
          setCurrentUser(null);
          setCurrentView('login');
          setSessionMessage(
            getApiErrorMessage(err, 'Não foi possível restaurar sua sessão. Faça login novamente.')
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsRestoringSession(false);
        }
      });

    return () => {
      cancelled = true;
      setUnauthorizedHandler(null);
    };
  }, []);

  const handleLogin = (user: User) => {
    setSessionMessage('');
    setCurrentUser(user);
    setCurrentView('dashboard');
  };

  const handleCadastro = (user: User) => {
    setSessionMessage('');
    setCurrentUser(user);
    setCurrentView('dashboard');
  };

  const handleLogout = () => {
    authService.logout();
    setSessionMessage('');
    setCurrentUser(null);
    setCurrentView('login');
  };

  const handleUpdateUser = (updatedUser: User) => {
    setCurrentUser(updatedUser);
  };

  if (isRestoringSession) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-emerald-50 to-green-100">
        <div className="bg-white rounded-2xl shadow-xl p-8 text-center">
          <div className="w-10 h-10 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-700 font-medium">Restaurando sua sessão...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {currentView === 'login' && (
        <Login
          onLogin={handleLogin}
          onCriarConta={() => {
            setSessionMessage('');
            setCurrentView('cadastro');
          }}
          initialMessage={sessionMessage}
        />
      )}

      {currentView === 'cadastro' && (
        <Cadastro
          onCadastro={handleCadastro}
          onVoltar={() => setCurrentView('login')}
        />
      )}

      {currentView === 'dashboard' && currentUser && (
        <Dashboard
          user={currentUser}
          onLogout={handleLogout}
          onUpdateUser={handleUpdateUser}
        />
      )}
    </div>
  );
}