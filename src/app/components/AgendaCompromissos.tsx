import { useState, useEffect, useCallback } from 'react';
import { Calendar as CalendarIcon, List, Plus, Edit, Trash2, Search, Clock, User as UserIcon, CheckCircle, XCircle } from 'lucide-react';
import type { User } from '@/app/App';
import type { Cliente } from '@/app/components/Clientes';
import { appointmentService, type CompromissoItem } from '@/app/services/appointmentService';
import { clientService } from '@/app/services/clientService';
import { serviceService, type ServicoItem } from '@/app/services/serviceService';
import { getApiErrorMessage } from '@/app/services/api';

type Servico = ServicoItem;
type Compromisso = CompromissoItem;

interface AgendaCompromissosProps {
  user: User;
}

export default function AgendaCompromissos({ user }: AgendaCompromissosProps) {
  const [visualizacao, setVisualizacao] = useState<'lista' | 'calendario'>('lista');
  const [busca, setBusca] = useState('');
  const [mostrarModal, setMostrarModal] = useState(false);
  const [mostrarJustificativa, setMostrarJustificativa] = useState(false);
  const [editando, setEditando] = useState<Compromisso | null>(null);
  const [compromissoAtual, setCompromissoAtual] = useState<Compromisso | null>(null);

  const [compromissos, setCompromissos] = useState<Compromisso[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [servicos, setServicos] = useState<Servico[]>([]);
  const [mostrarNovoCliente, setMostrarNovoCliente] = useState(false);

  // Estados controlados do modal de agendamento
  const [selectedClienteId, setSelectedClienteId] = useState('');
  const [selectedServicoId, setSelectedServicoId] = useState('');
  const [dataInput, setDataInput] = useState('');
  const [horaInput, setHoraInput] = useState('');

  // Estados de carregamento e feedback
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isSavingCliente, setIsSavingCliente] = useState(false);
  const [isSavingJustificativa, setIsSavingJustificativa] = useState(false);
  const [updatingStatusId, setUpdatingStatusId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [erro, setErro] = useState('');
  const [erroModal, setErroModal] = useState('');
  const [erroNovoCliente, setErroNovoCliente] = useState('');
  const [erroJustificativa, setErroJustificativa] = useState('');
  const [sucesso, setSucesso] = useState('');

  const carregarDados = useCallback(async () => {
    setIsLoading(true);
    setErro('');
    try {
      const [listaCompromissos, listaClientes, listaServicos] = await Promise.all([
        appointmentService.list(),
        clientService.list(),
        serviceService.list(),
      ]);
      setCompromissos(listaCompromissos);
      setClientes(listaClientes);
      setServicos(listaServicos);
    } catch (err) {
      setErro(getApiErrorMessage(err, 'Não foi possível carregar os dados da agenda.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    carregarDados();
  }, [carregarDados, user.id]);

  const mostrarSucessoTemporario = (msg: string) => {
    setSucesso(msg);
    setTimeout(() => setSucesso(''), 3500);
  };

  const ordenarCompromissos = (lista: Compromisso[]) =>
    [...lista].sort((a, b) =>
      a.data === b.data ? a.hora.localeCompare(b.hora) : a.data.localeCompare(b.data)
    );

  const compromissosFiltrados = compromissos.filter(c => {
    const clienteNome = clientes.find(cli => cli.id === c.clienteId)?.nome || c.clienteNome || '';
    const servicoNome = servicos.find(s => s.id === c.servicoId)?.descricao || c.servicoNome || '';
    return clienteNome.toLowerCase().includes(busca.toLowerCase()) ||
           servicoNome.toLowerCase().includes(busca.toLowerCase());
  });

  const handleNovoCompromisso = () => {
    setEditando(null);
    setSelectedClienteId('');
    setSelectedServicoId('');
    setDataInput('');
    setHoraInput('');
    setErroModal('');
    setMostrarModal(true);
  };

  const handleEditarCompromisso = (compromisso: Compromisso) => {
    setEditando(compromisso);
    setSelectedClienteId(String(compromisso.clienteId));
    setSelectedServicoId(String(compromisso.servicoId));
    setDataInput(compromisso.data);
    setHoraInput(compromisso.hora);
    setErroModal('');
    setMostrarModal(true);
  };

  const handleExcluirCompromisso = async (id: number) => {
    if (!confirm('Deseja realmente excluir este compromisso?')) {
      return;
    }

    setErro('');
    setSucesso('');
    setDeletingId(id);
    try {
      const res = await appointmentService.delete(id);
      setCompromissos((prev) => prev.filter(c => c.id !== id));
      mostrarSucessoTemporario(res.mensagem || 'Agendamento removido com sucesso!');
    } catch (err) {
      setErro(getApiErrorMessage(err, 'Não foi possível excluir o compromisso.'));
    } finally {
      setDeletingId(null);
    }
  };

  const handleSalvarCompromisso = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErroModal('');
    setErro('');

    const clienteId = parseInt(selectedClienteId, 10);
    const servicoId = parseInt(selectedServicoId, 10);

    if (!clienteId || !servicoId || !dataInput || !horaInput) {
      setErroModal('Preencha todos os campos obrigatórios.');
      return;
    }

    setIsSaving(true);
    try {
      if (editando) {
        const res = await appointmentService.update(editando.id, {
          clienteId,
          servicoId,
          data: dataInput,
          hora: horaInput,
        });
        setCompromissos((prev) =>
          ordenarCompromissos(
            prev.map(c => c.id === editando.id ? res.agendamento : c)
          )
        );
        mostrarSucessoTemporario(res.mensagem || 'Agendamento atualizado com sucesso!');
      } else {
        const res = await appointmentService.create({
          clienteId,
          servicoId,
          data: dataInput,
          hora: horaInput,
          status: 'agendado',
        });
        setCompromissos((prev) => ordenarCompromissos([...prev, res.agendamento]));
        mostrarSucessoTemporario(res.mensagem || 'Agendamento cadastrado com sucesso!');
      }

      setMostrarModal(false);
      setEditando(null);
    } catch (err) {
      setErroModal(getApiErrorMessage(err, 'Não foi possível salvar o compromisso.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleSalvarNovoCliente = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErroNovoCliente('');
    const formData = new FormData(e.currentTarget);

    const payload = {
      nome: (formData.get('nomeCliente') as string).trim(),
      telefone: (formData.get('telefoneCliente') as string).trim(),
      email: ((formData.get('emailCliente') as string) || '').trim(),
      observacoes: '',
    };

    setIsSavingCliente(true);
    try {
      const res = await clientService.create(payload);
      setClientes((prev) =>
        [...prev, res.cliente].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
      );
      setSelectedClienteId(String(res.cliente.id));
      setMostrarNovoCliente(false);
      mostrarSucessoTemporario(res.mensagem || 'Cliente cadastrado com sucesso!');
    } catch (err) {
      setErroNovoCliente(getApiErrorMessage(err, 'Não foi possível cadastrar o cliente.'));
    } finally {
      setIsSavingCliente(false);
    }
  };

  const handleAlterarStatus = async (compromisso: Compromisso, novoStatus: 'cumprido' | 'naoCumprido') => {
    if (novoStatus === 'naoCumprido') {
      setCompromissoAtual(compromisso);
      setErroJustificativa('');
      setMostrarJustificativa(true);
      return;
    }

    setErro('');
    setSucesso('');
    setUpdatingStatusId(compromisso.id);
    try {
      const res = await appointmentService.updateStatus(compromisso.id, 'cumprido');
      setCompromissos((prev) =>
        prev.map(c => c.id === compromisso.id ? res.agendamento : c)
      );
      mostrarSucessoTemporario(res.mensagem || 'Compromisso marcado como cumprido!');
    } catch (err) {
      setErro(getApiErrorMessage(err, 'Não foi possível atualizar o status do compromisso.'));
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleSalvarJustificativa = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErroJustificativa('');
    const formData = new FormData(e.currentTarget);
    const justificativa = (formData.get('justificativa') as string).trim();

    if (!justificativa) {
      setErroJustificativa('Informe a justificativa.');
      return;
    }

    if (!compromissoAtual) return;

    setIsSavingJustificativa(true);
    try {
      const res = await appointmentService.updateStatus(
        compromissoAtual.id,
        'naoCumprido',
        justificativa
      );
      setCompromissos((prev) =>
        prev.map(c => c.id === compromissoAtual.id ? res.agendamento : c)
      );
      setMostrarJustificativa(false);
      setCompromissoAtual(null);
      mostrarSucessoTemporario(res.mensagem || 'Status atualizado com sucesso!');
    } catch (err) {
      setErroJustificativa(getApiErrorMessage(err, 'Não foi possível salvar a justificativa.'));
    } finally {
      setIsSavingJustificativa(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'agendado': return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'cumprido': return 'bg-green-100 text-green-800 border-green-200';
      case 'naoCumprido': return 'bg-red-100 text-red-800 border-red-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'agendado': return 'Agendado';
      case 'cumprido': return 'Cumprido';
      case 'naoCumprido': return 'Não Cumprido';
      default: return status;
    }
  };

  const getClienteNome = (clienteId: number, clienteNome?: string) => {
    const cliente = clientes.find(c => c.id === clienteId);
    return cliente?.nome || clienteNome || 'Cliente não encontrado';
  };

  const getServicoNome = (servicoId: number, servicoNome?: string) => {
    const servico = servicos.find(s => s.id === servicoId);
    return servico?.descricao || servicoNome || 'Serviço não encontrado';
  };

  return (
    <div className="p-8">
      {/* Cabeçalho */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-800 mb-2">Agenda de Compromissos</h1>
        <p className="text-gray-600">Gerencie seus agendamentos e compromissos</p>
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
            onClick={carregarDados}
            className="text-red-800 font-medium underline ml-4"
          >
            Tentar novamente
          </button>
        </div>
      )}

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
              placeholder="Buscar por cliente ou serviço..."
              className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
            />
          </div>

          {/* Botões de Visualização */}
          <div className="flex items-center gap-2 bg-gray-100 rounded-lg p-1">
            <button
              onClick={() => setVisualizacao('lista')}
              className={`px-4 py-2 rounded-md flex items-center gap-2 transition-colors ${
                visualizacao === 'lista'
                  ? 'bg-white text-emerald-600 shadow-sm'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
            >
              <List className="w-4 h-4" />
              Lista
            </button>
            <button
              onClick={() => setVisualizacao('calendario')}
              className={`px-4 py-2 rounded-md flex items-center gap-2 transition-colors ${
                visualizacao === 'calendario'
                  ? 'bg-white text-emerald-600 shadow-sm'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
            >
              <CalendarIcon className="w-4 h-4" />
              Calendário
            </button>
          </div>

          {/* Botão Novo */}
          <button
            onClick={handleNovoCompromisso}
            className="bg-emerald-600 text-white px-6 py-2 rounded-lg hover:bg-emerald-700 transition-colors flex items-center gap-2 shadow-md"
          >
            <Plus className="w-5 h-5" />
            Novo Compromisso
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="bg-white rounded-lg shadow-md p-12 text-center">
          <div className="w-8 h-8 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-gray-500">Carregando compromissos...</p>
        </div>
      ) : (
        <>
          {/* Lista de Compromissos */}
          {visualizacao === 'lista' && (
            <div className="bg-white rounded-lg shadow-md overflow-hidden">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-6 py-4 text-left text-sm font-medium text-gray-700">Cliente</th>
                    <th className="px-6 py-4 text-left text-sm font-medium text-gray-700">Serviço</th>
                    <th className="px-6 py-4 text-left text-sm font-medium text-gray-700">Data</th>
                    <th className="px-6 py-4 text-left text-sm font-medium text-gray-700">Hora</th>
                    <th className="px-6 py-4 text-left text-sm font-medium text-gray-700">Status</th>
                    <th className="px-6 py-4 text-left text-sm font-medium text-gray-700">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {compromissosFiltrados.map((compromisso) => (
                    <tr key={compromisso.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-emerald-100 rounded-full flex items-center justify-center">
                            <UserIcon className="w-5 h-5 text-emerald-600" />
                          </div>
                          <span className="font-medium text-gray-800">
                            {getClienteNome(compromisso.clienteId, compromisso.clienteNome)}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-gray-700">
                        {getServicoNome(compromisso.servicoId, compromisso.servicoNome)}
                      </td>
                      <td className="px-6 py-4 text-gray-700">
                        {new Date(compromisso.data + 'T00:00:00').toLocaleDateString('pt-BR')}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2 text-gray-700">
                          <Clock className="w-4 h-4" />
                          {compromisso.hora}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-col gap-2">
                          <span className={`px-3 py-1 rounded-full text-xs font-medium border ${getStatusColor(compromisso.status)}`}>
                            {getStatusLabel(compromisso.status)}
                          </span>
                          {compromisso.status === 'agendado' && (
                            <div className="flex gap-1">
                              <button
                                onClick={() => handleAlterarStatus(compromisso, 'cumprido')}
                                disabled={updatingStatusId === compromisso.id}
                                className="px-2 py-1 bg-green-50 text-green-700 rounded text-xs hover:bg-green-100 transition-colors flex items-center gap-1 disabled:opacity-50"
                                title="Marcar como cumprido"
                              >
                                <CheckCircle className="w-3 h-3" />
                                Cumprido
                              </button>
                              <button
                                onClick={() => handleAlterarStatus(compromisso, 'naoCumprido')}
                                disabled={updatingStatusId === compromisso.id}
                                className="px-2 py-1 bg-red-50 text-red-700 rounded text-xs hover:bg-red-100 transition-colors flex items-center gap-1 disabled:opacity-50"
                                title="Marcar como não cumprido"
                              >
                                <XCircle className="w-3 h-3" />
                                Não Cumprido
                              </button>
                            </div>
                          )}
                          {compromisso.justificativa && (
                            <span className="text-xs text-gray-600 italic">
                              {compromisso.justificativa}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleEditarCompromisso(compromisso)}
                            disabled={deletingId === compromisso.id}
                            className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors disabled:opacity-50"
                            title="Editar"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleExcluirCompromisso(compromisso.id)}
                            disabled={deletingId === compromisso.id}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
                            title="Excluir"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {compromissosFiltrados.length === 0 && (
                <div className="text-center py-12">
                  <CalendarIcon className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-500">Nenhum compromisso encontrado</p>
                </div>
              )}
            </div>
          )}

          {/* Visualização Calendário */}
          {visualizacao === 'calendario' && (
            <div className="bg-white rounded-lg shadow-md p-8">
              <div className="text-center py-12">
                <CalendarIcon className="w-24 h-24 text-emerald-600 mx-auto mb-4" />
                <h3 className="text-xl font-bold text-gray-800 mb-2">Visualização em Calendário</h3>
                <p className="text-gray-600 mb-6">
                  Os compromissos aparecem abaixo organizados por data.
                </p>
                {compromissosFiltrados.length === 0 ? (
                  <p className="text-gray-500">Nenhum compromisso encontrado</p>
                ) : (
                  <div className="max-w-3xl mx-auto">
                    {Object.entries(
                      compromissosFiltrados.reduce((acc, c) => {
                        if (!acc[c.data]) acc[c.data] = [];
                        acc[c.data].push(c);
                        return acc;
                      }, {} as Record<string, Compromisso[]>)
                    ).map(([data, comps]) => (
                      <div key={data} className="mb-6 text-left">
                        <h4 className="font-bold text-gray-800 mb-3 border-b pb-2">
                          {new Date(data + 'T00:00:00').toLocaleDateString('pt-BR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                        </h4>
                        <div className="space-y-2">
                          {comps.map(c => (
                            <div key={c.id} className="flex items-center gap-4 p-4 bg-gray-50 rounded-lg">
                              <div className="w-16 text-center">
                                <span className="font-bold text-emerald-600">{c.hora}</span>
                              </div>
                              <div className="flex-1">
                                <p className="font-medium text-gray-800">
                                  {getClienteNome(c.clienteId, c.clienteNome)}
                                </p>
                                <p className="text-sm text-gray-600">
                                  {getServicoNome(c.servicoId, c.servicoNome)}
                                </p>
                              </div>
                              <span className={`px-3 py-1 rounded-full text-xs font-medium border ${getStatusColor(c.status)}`}>
                                {getStatusLabel(c.status)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* Modal de Cadastro/Edição */}
      {mostrarModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-2xl p-8 max-w-2xl w-full mx-4">
            <h2 className="text-2xl font-bold text-gray-800 mb-6">
              {editando ? 'Editar Compromisso' : 'Novo Compromisso'}
            </h2>
            <form onSubmit={handleSalvarCompromisso}>
              <div className="space-y-4 mb-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Cliente *
                  </label>
                  <div className="flex gap-2">
                    <select
                      name="clienteId"
                      required
                      disabled={isSaving}
                      value={selectedClienteId}
                      onChange={(e) => setSelectedClienteId(e.target.value)}
                      className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 disabled:bg-gray-50"
                    >
                      <option value="">Selecione um cliente</option>
                      {clientes.map(cliente => (
                        <option key={cliente.id} value={cliente.id}>
                          {cliente.nome}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => {
                        setErroNovoCliente('');
                        setMostrarNovoCliente(true);
                      }}
                      className="px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors disabled:opacity-50"
                      title="Novo Cliente"
                    >
                      <Plus className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Serviço *
                  </label>
                  <select
                    name="servicoId"
                    required
                    disabled={isSaving}
                    value={selectedServicoId}
                    onChange={(e) => setSelectedServicoId(e.target.value)}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 disabled:bg-gray-50"
                  >
                    <option value="">Selecione um serviço</option>
                    {servicos
                      .filter(s => s.disponivel || String(s.id) === selectedServicoId)
                      .map(servico => (
                        <option key={servico.id} value={servico.id}>
                          {servico.descricao} - R$ {servico.preco.toFixed(2)}
                        </option>
                      ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Data *
                    </label>
                    <input
                      type="date"
                      name="data"
                      required
                      disabled={isSaving}
                      value={dataInput}
                      onChange={(e) => setDataInput(e.target.value)}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 disabled:bg-gray-50"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Hora *
                    </label>
                    <input
                      type="time"
                      name="hora"
                      required
                      disabled={isSaving}
                      value={horaInput}
                      onChange={(e) => setHoraInput(e.target.value)}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 disabled:bg-gray-50"
                    />
                  </div>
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

      {/* Modal de Novo Cliente */}
      {mostrarNovoCliente && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[60]">
          <div className="bg-white rounded-lg shadow-2xl p-8 max-w-lg w-full mx-4">
            <h2 className="text-2xl font-bold text-gray-800 mb-6">Cadastrar Novo Cliente</h2>
            <form onSubmit={handleSalvarNovoCliente}>
              <div className="space-y-4 mb-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Nome Completo *
                  </label>
                  <input
                    type="text"
                    name="nomeCliente"
                    required
                    disabled={isSavingCliente}
                    placeholder="Digite o nome do cliente"
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 disabled:bg-gray-50"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Telefone *
                  </label>
                  <input
                    type="tel"
                    name="telefoneCliente"
                    required
                    disabled={isSavingCliente}
                    placeholder="(00) 00000-0000"
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 disabled:bg-gray-50"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    E-mail
                  </label>
                  <input
                    type="email"
                    name="emailCliente"
                    disabled={isSavingCliente}
                    placeholder="email@exemplo.com"
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 disabled:bg-gray-50"
                  />
                </div>

                {erroNovoCliente && (
                  <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
                    {erroNovoCliente}
                  </div>
                )}
              </div>

              <div className="flex gap-4">
                <button
                  type="button"
                  disabled={isSavingCliente}
                  onClick={() => {
                    setMostrarNovoCliente(false);
                    setErroNovoCliente('');
                  }}
                  className="flex-1 bg-gray-200 text-gray-700 py-3 px-4 rounded-lg hover:bg-gray-300 transition-colors font-medium disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingCliente}
                  className="flex-1 bg-emerald-600 text-white py-3 px-4 rounded-lg hover:bg-emerald-700 transition-colors font-medium disabled:opacity-50"
                >
                  {isSavingCliente ? 'Salvando...' : 'Salvar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Justificativa */}
      {mostrarJustificativa && compromissoAtual && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-2xl p-8 max-w-lg w-full mx-4">
            <h2 className="text-2xl font-bold text-gray-800 mb-4">Compromisso Não Cumprido</h2>
            <p className="text-gray-600 mb-6">
              Por favor, informe o motivo pelo qual o compromisso não foi cumprido:
            </p>
            <form onSubmit={handleSalvarJustificativa}>
              <div className="mb-6 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Justificativa *
                  </label>
                  <textarea
                    name="justificativa"
                    required
                    disabled={isSavingJustificativa}
                    rows={4}
                    placeholder="Descreva o motivo..."
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 disabled:bg-gray-50"
                  />
                </div>

                {erroJustificativa && (
                  <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
                    {erroJustificativa}
                  </div>
                )}
              </div>

              <div className="flex gap-4">
                <button
                  type="button"
                  disabled={isSavingJustificativa}
                  onClick={() => {
                    setMostrarJustificativa(false);
                    setCompromissoAtual(null);
                    setErroJustificativa('');
                  }}
                  className="flex-1 bg-gray-200 text-gray-700 py-3 px-4 rounded-lg hover:bg-gray-300 transition-colors font-medium disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingJustificativa}
                  className="flex-1 bg-red-600 text-white py-3 px-4 rounded-lg hover:bg-red-700 transition-colors font-medium disabled:opacity-50"
                >
                  {isSavingJustificativa ? 'Salvando...' : 'Salvar Justificativa'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
