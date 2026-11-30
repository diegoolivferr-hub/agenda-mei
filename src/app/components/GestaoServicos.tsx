import { useState, useEffect, useCallback } from 'react';
import { Briefcase, Plus, Edit, Trash2, Search, DollarSign, ToggleLeft, ToggleRight } from 'lucide-react';
import type { User } from '@/app/App';
import { serviceService, type ServicoItem } from '@/app/services/serviceService';
import { getApiErrorMessage } from '@/app/services/api';

type Servico = ServicoItem;

interface GestaoServicosProps {
  user: User;
}

export default function GestaoServicos({ user }: GestaoServicosProps) {
  const [busca, setBusca] = useState('');
  const [mostrarModal, setMostrarModal] = useState(false);
  const [editando, setEditando] = useState<Servico | null>(null);
  const [servicos, setServicos] = useState<Servico[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [erro, setErro] = useState('');
  const [erroModal, setErroModal] = useState('');
  const [sucesso, setSucesso] = useState('');

  const carregarServicos = useCallback(async () => {
    setIsLoading(true);
    setErro('');
    try {
      const lista = await serviceService.list();
      setServicos(lista);
    } catch (err) {
      setErro(getApiErrorMessage(err, 'Não foi possível carregar os serviços.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    carregarServicos();
  }, [carregarServicos, user.id]);

  const mostrarSucessoTemporario = (msg: string) => {
    setSucesso(msg);
    setTimeout(() => setSucesso(''), 3500);
  };

  const servicosFiltrados = servicos.filter(s =>
    s.descricao.toLowerCase().includes(busca.toLowerCase()) ||
    s.categoria.toLowerCase().includes(busca.toLowerCase())
  );

  const handleNovoServico = () => {
    setEditando(null);
    setErroModal('');
    setMostrarModal(true);
  };

  const handleEditarServico = (servico: Servico) => {
    setEditando(servico);
    setErroModal('');
    setMostrarModal(true);
  };

  const handleExcluirServico = async (id: number) => {
    if (!confirm('Deseja realmente excluir este serviço?')) {
      return;
    }

    setErro('');
    setSucesso('');
    setDeletingId(id);
    try {
      const res = await serviceService.delete(id);
      setServicos((prev) => prev.filter(s => s.id !== id));
      mostrarSucessoTemporario(res.mensagem || 'Serviço removido com sucesso!');
    } catch (err) {
      setErro(getApiErrorMessage(err, 'Não foi possível excluir o serviço.'));
    } finally {
      setDeletingId(null);
    }
  };

  const handleToggleDisponibilidade = async (servico: Servico) => {
    setErro('');
    setSucesso('');
    setTogglingId(servico.id);
    try {
      const res = await serviceService.update(servico.id, {
        disponivel: !servico.disponivel,
      });
      setServicos((prev) =>
        prev.map(s => s.id === servico.id ? res.servico : s)
      );
      mostrarSucessoTemporario(
        res.servico.disponivel
          ? 'Serviço ativado com sucesso!'
          : 'Serviço marcado como indisponível.'
      );
    } catch (err) {
      setErro(getApiErrorMessage(err, 'Não foi possível alterar a disponibilidade do serviço.'));
    } finally {
      setTogglingId(null);
    }
  };

  const handleSalvarServico = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErroModal('');
    setErro('');
    const formData = new FormData(e.currentTarget);

    const payload = {
      descricao: (formData.get('descricao') as string).trim(),
      categoria: (formData.get('categoria') as string).trim(),
      preco: parseFloat(formData.get('preco') as string),
      disponivel: formData.get('disponivel') === 'on',
      observacoes: ((formData.get('observacoes') as string) || '').trim(),
    };

    setIsSaving(true);
    try {
      if (editando) {
        const res = await serviceService.update(editando.id, payload);
        setServicos((prev) =>
          prev
            .map(s => s.id === editando.id ? res.servico : s)
            .sort((a, b) => a.descricao.localeCompare(b.descricao, 'pt-BR'))
        );
        mostrarSucessoTemporario(res.mensagem || 'Serviço atualizado com sucesso!');
      } else {
        const res = await serviceService.create(payload);
        setServicos((prev) =>
          [...prev, res.servico].sort((a, b) => a.descricao.localeCompare(b.descricao, 'pt-BR'))
        );
        mostrarSucessoTemporario(res.mensagem || 'Serviço cadastrado com sucesso!');
      }

      setMostrarModal(false);
      setEditando(null);
    } catch (err) {
      setErroModal(getApiErrorMessage(err, 'Não foi possível salvar o serviço.'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="p-8">
      {/* Cabeçalho */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-800 mb-2">Gestão de Serviços</h1>
        <p className="text-gray-600">Cadastre e gerencie os serviços oferecidos</p>
      </div>

      {/* Mensagens de feedback */}
      {sucesso && (
        <div className="mb-6 bg-green-50 border border-green-200 text-green-700 px-6 py-4 rounded-lg text-sm font-medium">
          {sucesso}
        </div>
      )}

      {erro && (
        <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-6 py-4 rounded-lg text-sm flex items-center justify-between">
          <span>{erro}</span>
          <button
            type="button"
            onClick={carregarServicos}
            className="text-red-800 font-medium underline ml-4"
          >
            Tentar novamente
          </button>
        </div>
      )}

      {/* Estatísticas */}
      <div className="grid grid-cols-3 gap-6 mb-6">
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm mb-1">Total de Serviços</p>
              <p className="text-3xl font-bold text-gray-800">{servicos.length}</p>
            </div>
            <div className="w-12 h-12 bg-emerald-100 rounded-lg flex items-center justify-center">
              <Briefcase className="w-6 h-6 text-emerald-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm mb-1">Serviços Ativos</p>
              <p className="text-3xl font-bold text-emerald-600">{servicos.filter(s => s.disponivel).length}</p>
            </div>
            <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
              <ToggleRight className="w-6 h-6 text-green-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm mb-1">Preço Médio</p>
              <p className="text-3xl font-bold text-blue-600">
                R$ {servicos.length > 0 ? (servicos.reduce((acc, s) => acc + s.preco, 0) / servicos.length).toFixed(0) : '0'}
              </p>
            </div>
            <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
              <DollarSign className="w-6 h-6 text-blue-600" />
            </div>
          </div>
        </div>
      </div>

      {/* Barra de Ações */}
      <div className="bg-white rounded-lg shadow-md p-6 mb-6">
        <div className="flex items-center justify-between gap-4">
          {/* Busca */}
          <div className="flex-1 max-w-md relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search className="h-5 w-5 text-gray-400" />
            </div>
            <input
              type="text"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por descrição ou categoria..."
              className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
            />
          </div>

          {/* Botão Novo */}
          <button
            onClick={handleNovoServico}
            className="bg-emerald-600 text-white px-6 py-2 rounded-lg hover:bg-emerald-700 transition-colors flex items-center gap-2 shadow-md"
          >
            <Plus className="w-5 h-5" />
            Novo Serviço
          </button>
        </div>
      </div>

      {/* Grid de Serviços */}
      {isLoading ? (
        <div className="bg-white rounded-lg shadow-md p-12 text-center">
          <div className="w-8 h-8 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-gray-500">Carregando serviços...</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-6">
            {servicosFiltrados.map((servico) => (
              <div
                key={servico.id}
                className={`bg-white rounded-lg shadow-md overflow-hidden transition-all ${servico.disponivel ? 'border-l-4 border-emerald-500' : 'border-l-4 border-gray-300 opacity-75'
                  }`}
              >
                <div className="p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="text-xl font-bold text-gray-800">{servico.descricao}</h3>
                        <span className="text-xs px-2 py-1 bg-blue-100 text-blue-800 rounded-full font-medium">
                          {servico.categoria}
                        </span>
                      </div>
                      {servico.observacoes && (
                        <p className="text-gray-600 text-sm mb-3">{servico.observacoes}</p>
                      )}
                      <div className="flex items-baseline gap-2">
                        <span className="text-3xl font-bold text-emerald-600">
                          R$ {servico.preco.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    {/* Toggle Disponibilidade */}
                    <button
                      onClick={() => handleToggleDisponibilidade(servico)}
                      disabled={togglingId === servico.id}
                      className={`p-2 rounded-lg transition-colors disabled:opacity-50 ${servico.disponivel
                          ? 'text-emerald-600 hover:bg-emerald-50'
                          : 'text-gray-400 hover:bg-gray-50'
                        }`}
                      title={servico.disponivel ? 'Desativar' : 'Ativar'}
                    >
                      {servico.disponivel ? (
                        <ToggleRight className="w-8 h-8" />
                      ) : (
                        <ToggleLeft className="w-8 h-8" />
                      )}
                    </button>
                  </div>

                  {/* Status */}
                  <div className="mb-4">
                    <span className={`px-3 py-1 rounded-full text-xs font-medium ${servico.disponivel
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-gray-100 text-gray-800'
                      }`}>
                      {servico.disponivel ? '✓ Disponível' : '✗ Indisponível'}
                    </span>
                  </div>

                  {/* Ações */}
                  <div className="flex gap-2 pt-4 border-t border-gray-200">
                    <button
                      onClick={() => handleEditarServico(servico)}
                      disabled={deletingId === servico.id}
                      className="flex-1 bg-blue-50 text-blue-600 py-2 px-4 rounded-lg hover:bg-blue-100 transition-colors flex items-center justify-center gap-2 font-medium disabled:opacity-50"
                    >
                      <Edit className="w-4 h-4" />
                      Editar
                    </button>
                    <button
                      onClick={() => handleExcluirServico(servico.id)}
                      disabled={deletingId === servico.id}
                      className="flex-1 bg-red-50 text-red-600 py-2 px-4 rounded-lg hover:bg-red-100 transition-colors flex items-center justify-center gap-2 font-medium disabled:opacity-50"
                    >
                      <Trash2 className="w-4 h-4" />
                      {deletingId === servico.id ? 'Excluindo...' : 'Excluir'}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {servicosFiltrados.length === 0 && (
            <div className="bg-white rounded-lg shadow-md p-12 text-center">
              <Briefcase className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500">Nenhum serviço encontrado</p>
            </div>
          )}
        </>
      )}

      {/* Modal de Cadastro/Edição */}
      {mostrarModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-2xl p-8 max-w-2xl w-full mx-4">
            <h2 className="text-2xl font-bold text-gray-800 mb-6">
              {editando ? 'Editar Serviço' : 'Novo Serviço'}
            </h2>
            <form onSubmit={handleSalvarServico}>
              <div className="space-y-4 mb-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Nome/Descrição do Serviço *
                  </label>
                  <input
                    type="text"
                    name="descricao"
                    required
                    disabled={isSaving}
                    placeholder="Ex: Corte de Cabelo"
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 disabled:bg-gray-50"
                    defaultValue={editando?.descricao}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Categoria
                    </label>
                    <select
                      name="categoria"
                      disabled={isSaving}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 disabled:bg-gray-50"
                      defaultValue={editando?.categoria}
                    >
                      <option value="Beleza">Beleza</option>
                      <option value="Manutenção">Manutenção</option>
                      <option value="Consultoria">Consultoria</option>
                      <option value="Limpeza">Limpeza</option>
                      <option value="Design">Design</option>
                      <option value="Outros">Outros</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Valor (R$) *
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <DollarSign className="h-5 w-5 text-gray-400" />
                      </div>
                      <input
                        type="number"
                        name="preco"
                        required
                        disabled={isSaving}
                        step="0.01"
                        min="0"
                        placeholder="0,00"
                        className="w-full pl-10 pr-3 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 disabled:bg-gray-50"
                        defaultValue={editando?.preco}
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Observações
                  </label>
                  <textarea
                    name="observacoes"
                    rows={2}
                    disabled={isSaving}
                    placeholder="Informações adicionais sobre o serviço..."
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 disabled:bg-gray-50"
                    defaultValue={editando?.observacoes || ''}
                  />
                </div>

                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    id="disponivel"
                    name="disponivel"
                    disabled={isSaving}
                    defaultChecked={editando?.disponivel ?? true}
                    className="w-5 h-5 text-emerald-600 border-gray-300 rounded focus:ring-emerald-500"
                  />
                  <label htmlFor="disponivel" className="text-sm font-medium text-gray-700">
                    Serviço ativo e disponível para agendamento
                  </label>
                </div>

                {erroModal && (
                  <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
                    {erroModal}
                  </div>
                )}
              </div>

              <div className="flex gap-4">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => {
                    setMostrarModal(false);
                    setEditando(null);
                    setErroModal('');
                  }}
                  className="flex-1 bg-gray-200 text-gray-700 py-3 px-4 rounded-lg hover:bg-gray-300 transition-colors font-medium disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex-1 bg-emerald-600 text-white py-3 px-4 rounded-lg hover:bg-emerald-700 transition-colors font-medium disabled:opacity-50"
                >
                  {isSaving ? 'Salvando...' : 'Salvar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
