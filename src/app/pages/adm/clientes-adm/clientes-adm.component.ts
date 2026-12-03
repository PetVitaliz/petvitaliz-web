import { TPipe } from '../../../core/i18n/t.pipe';
import { SoLetrasDirective } from '../../../core/directives/filtro-campo.directive';
import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpParams } from '@angular/common/http';
import { mensagemDeErro } from '../../../core/utils/mensagem-erro';
import { environment } from '../../../environments/environment';
import { PLAN_NAMES, PlanId, getPlanId } from '../../../core/plan-coverage';

interface ClienteAdm {
  id_pet?: number;
  nome: string;
  pet: string;
  idade: string;
  tutor: string;
  telefone: string;
  status: 'Ativo' | 'Em tratamento' | 'Inativo';
  especie: 'Cão' | 'Gato';
  observacoes?: string;
  foto_url?: string;
}

interface ConsultaAdm {
  data: string;
  horario: string;
  veterinario: string;
  procedimento: string;
  observacao: string;
}

@Component({
  selector: 'app-clientes-adm',
  standalone: true,
  imports: [TPipe, CommonModule, FormsModule, SoLetrasDirective],
  templateUrl: './clientes-adm.component.html',
  styleUrl: './clientes-adm.component.css'
})
export class ClientesAdmComponent implements OnInit {

  busca = '';
  especie = 'Todas';
  filtroPlano = 'todos';
  status = 'Todos';

  paginaAtual = 1;
  itensPorPagina = 6;

  modalClienteAberto = false;
  modalProntuarioAberto = false;
  modalAgendarAberto = false;

  modoEdicao = false;
  clienteSelecionado: ClienteAdm | null = null;

  novoCliente: ClienteAdm = this.criarClienteVazio();
  novaConsulta: ConsultaAdm = this.criarConsultaVazia();

  clientes: ClienteAdm[] = [];
  carregando = false;

  clienteParaExcluir: ClienteAdm | null = null;
  toast: { texto: string; tipo: 'ok' | 'erro' } | null = null;
  private toastTimer: any;

  readonly filtrosStatus = ['Todos', 'Ativo', 'Em tratamento', 'Inativo'];

  constructor(private http: HttpClient) {}

  ngOnInit(): void {
    this.carregarClientesDoBanco();
    this.carregarProdutos();
  }

  // ---------- Plano de cada pet ----------

  private produtos: Record<number, string> = {};
  /** A resposta do servidor traz alguma informação de plano? */
  apiTemPlano = false;

  private carregarProdutos(): void {
    this.http.get<any>(`${environment.apiUrl}/adm/listar/produtos`, { withCredentials: true }).subscribe({
      next: (res) => {
        this.produtos = {};
        (res?.produtos || []).forEach((p: any) => { this.produtos[Number(p.id_produto)] = String(p.nome || ''); });
      },
      error: () => {}
    });
  }

  private static readonly CHAVES_PLANO = ['plano', 'plano_nome', 'nome_plano', 'planoNome', 'produto', 'assinatura', 'id_produto', 'tem_plano', 'planos', 'include'];

  /** Procura o plano nos campos mais prováveis da resposta (do pet ou do tutor). */
  planoDe(c: any): { nome: string; nivel: PlanId | 'outro' } | null {
    if (!c) return null;
    const lista = Array.isArray(c.planos) ? c.planos : [];
    const doPet = lista.find((p: any) => Number(p?.id_pet) === Number(c.id_pet)) || lista[0];
    const candidatos = [
      c.plano, c.plano_nome, c.nome_plano, c.planoNome, c.plano?.nome, c.produto?.nome,
      c.assinatura?.nome, c.assinatura?.plano, c.assinatura?.produto?.nome, c.include?.nome,
      doPet?.produto?.nome, doPet?.nome,
      c.id_produto ? this.produtos[Number(c.id_produto)] : null,
      c.assinatura?.id_produto ? this.produtos[Number(c.assinatura.id_produto)] : null
    ];
    for (const v of candidatos) {
      if (typeof v === 'string' && v.trim()) {
        const nome = v.split(' | ')[0].trim();
        const id = getPlanId(nome);
        return { nome: id ? PLAN_NAMES[id] : nome, nivel: id || 'outro' };
      }
    }
    return null;
  }

  get totalComPlano(): number {
    return this.clientes.filter(c => this.planoDe(c)).length;
  }

  private passaPlano(c: any): boolean {
    if (this.filtroPlano === 'todos') return true;
    const p = this.planoDe(c);
    if (this.filtroPlano === 'com') return !!p;
    if (this.filtroPlano === 'sem') return !p;
    return p?.nivel === this.filtroPlano;
  }

  carregarClientesDoBanco(): void {
    this.carregando = true;
    this.http.get<any>(`${environment.apiUrl}/adm/listar/clientes`, { withCredentials: true }).subscribe({
      next: (res) => {
        if (res && res.clientes) {
          this.clientes = res.clientes;
          this.apiTemPlano = this.clientes.some((c: any) => ClientesAdmComponent.CHAVES_PLANO.some(k => k in (c || {})));
        }
        this.carregando = false;
      },
      error: (err) => {
        console.error('Erro ao buscar diretório de clientes:', err);
        this.carregando = false;
      }
    });
  }

  criarClienteVazio(): ClienteAdm {
    return {
      nome: '',
      pet: '',
      idade: '',
      tutor: '',
      telefone: '',
      status: 'Ativo',
      especie: 'Cão'
    };
  }

  criarConsultaVazia(): ConsultaAdm {
    return {
      data: '',
      horario: '',
      veterinario: 'Dr. Ricardo Silva',
      procedimento: 'Consulta de Rotina',
      observacao: ''
    };
  }

  obterInicial(nome: string): string {
    if (!nome || !nome.trim()) return '?';
    return nome.trim().charAt(0).toUpperCase();
  }

  get clientesFiltrados(): ClienteAdm[] {
    return this.clientes.filter(cliente => {
      const termo = this.busca.trim().toLowerCase();
      const texto = `
        ${cliente.nome}
        ${cliente.pet}
        ${cliente.tutor}
        ${cliente.telefone}
      `.toLowerCase();

      const passaBusca = texto.includes(termo);
      const passaEspecie = this.especie === 'Todas' || this.especieDoPet(cliente) === this.especie;
      const passaStatus = this.status === 'Todos' || cliente.status === this.status;

      return passaBusca && passaEspecie && passaStatus && this.passaPlano(cliente);
    });
  }

  get totalPaginas(): number {
    return Math.max(Math.ceil(this.clientesFiltrados.length / this.itensPorPagina), 1);
  }

  get paginas(): number[] {
    return Array.from({ length: this.totalPaginas }, (_, i) => i + 1);
  }

  get clientesPaginados(): ClienteAdm[] {
    const inicio = (this.paginaAtual - 1) * this.itensPorPagina;
    return this.clientesFiltrados.slice(inicio, inicio + this.itensPorPagina);
  }

  aplicarFiltros(): void {
    this.paginaAtual = 1;
  }

  limparFiltros(): void {
    this.busca = '';
    this.especie = 'Todas';
    this.status = 'Todos';
    this.filtroPlano = 'todos';
    this.paginaAtual = 1;
  }

  mudarPagina(pagina: number): void {
    if (pagina >= 1 && pagina <= this.totalPaginas) {
      this.paginaAtual = pagina;
    }
  }

  editarCliente(cliente: ClienteAdm): void {
    this.modoEdicao = true;
    this.clienteSelecionado = cliente;
    this.novoCliente = { ...cliente };
    this.modalClienteAberto = true;
  }

  salvarCliente(): void {
    if (!this.novoCliente.nome.trim() || !this.novoCliente.pet.trim()) {
      this.mostrarToast('Preencha os campos obrigatórios identificadores do Pet.', 'erro');
      return;
    }

    if (this.modoEdicao && this.clienteSelecionado) {
      Object.assign(this.clienteSelecionado, this.novoCliente);
    }

    this.fecharModais();
    this.paginaAtual = 1;
  }

  abrirProntuario(cliente: ClienteAdm): void {
    this.clienteSelecionado = cliente;
    this.modalProntuarioAberto = true;
  }

  abrirAgendamento(cliente: ClienteAdm): void {
    this.clienteSelecionado = cliente;
    this.novaConsulta = this.criarConsultaVazia();
    this.horarioSemProfissional = false;
    this.modalAgendarAberto = true;
  }

  horarioSemProfissional = false;

  private servicoDaConsulta(): string {
    return this.novaConsulta.procedimento.toLowerCase().includes('tosa') ? 'tosador' : 'veterinario';
  }

  verificarDisponibilidade(): void {
    this.horarioSemProfissional = false;
    const { data, horario } = this.novaConsulta;
    if (!data || !horario) return;

    const params = new HttpParams().set('servico', this.servicoDaConsulta()).set('data', data);
    this.http.get<any>(`${environment.apiUrl}/adm/agendamento/horarios`, { params, withCredentials: true }).subscribe({
      next: (res) => {
        if (data !== this.novaConsulta.data || horario !== this.novaConsulta.horario) return;
        const indisponiveis: string[] = res?.indisponiveis || [];
        this.horarioSemProfissional = res?.profissionais === 0 || indisponiveis.includes(horario.slice(0, 5));
      },
      error: () => {
        this.horarioSemProfissional = false;
      }
    });
  }

  salvarAgendamento(): void {
    if (!this.novaConsulta.data || !this.novaConsulta.horario) {
      this.mostrarToast('Informe a data e o horário da consulta.', 'erro');
      return;
    }

    const payload = {
      servico: this.servicoDaConsulta(),
      id_pet: this.clienteSelecionado?.id_pet,
      data_consulta: this.novaConsulta.data,
      hora_inicio: this.novaConsulta.horario,
      observacoes: this.novaConsulta.observacao
    };

    this.http.post(`${environment.apiUrl}/adm/agendamento`, payload, { withCredentials: true }).subscribe({
      next: () => {
        this.mostrarToast(`Consulta para ${this.clienteSelecionado?.nome} agendada com sucesso!`, 'ok');
        this.fecharModais();
      },
      error: (err) => {
        this.mostrarToast(mensagemDeErro(err, 'Erro ao processar agendamento.'), 'erro');
        if (err?.status === 409) {
          this.verificarDisponibilidade();
        }
      }
    });
  }

  alternarStatus(cliente: ClienteAdm): void {
    cliente.status = cliente.status === 'Inativo' ? 'Ativo' : 'Inativo';
  }

  excluirCliente(cliente: ClienteAdm): void {
    this.clienteParaExcluir = cliente;
  }

  cancelarExclusao(): void {
    this.clienteParaExcluir = null;
  }

  confirmarExclusao(): void {
    const cliente = this.clienteParaExcluir;
    this.clienteParaExcluir = null;
    if (!cliente) return;

    if (cliente.id_pet) {
      this.http.delete(`${environment.apiUrl}/adm/listar/clientes/excluir/${cliente.id_pet}`, { withCredentials: true }).subscribe({
        next: () => {
          this.carregarClientesDoBanco();
          this.paginaAtual = 1;
        },
        error: (err) => this.mostrarToast(mensagemDeErro(err, 'Erro ao excluir pet.'), 'erro')
      });
    } else {
      this.clientes = this.clientes.filter(c => c !== cliente);
    }
  }

  get totalCaes(): number {
    return this.clientes.filter(c => this.especieDoPet(c) === 'Cão').length;
  }

  get totalGatos(): number {
    return this.clientes.filter(c => this.especieDoPet(c) === 'Gato').length;
  }

  /**
   * Descobre a espécie do pet olhando o campo "especie" e, se não bater,
   * o campo "pet" (a API às vezes manda a espécie ali: "cachorro", "gato"...).
   */
  especieDoPet(cliente: ClienteAdm): string {
    const texto = `${cliente.especie || ''} ${cliente.pet || ''}`
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();

    if (/\b(cao|caes|cachorr|canin|dog)/.test(texto)) return 'Cão';
    if (/\b(gat|felin|cat)/.test(texto)) return 'Gato';
    if (/\b(ave|aves|passaro|calopsita|periquito|papagaio|bird)/.test(texto)) return 'Ave';
    if (/\b(coelh|rabbit)/.test(texto)) return 'Coelho';
    if (/\b(reptil|repteis|tartaruga|jabuti|lagart|cobra|iguana|serpente)/.test(texto)) return 'Réptil';
    return 'Outro';
  }

  classeEspecie(especie: string): string {
    const mapa: Record<string, string> = {
      'Cão': 'esp-cao', 'Gato': 'esp-gato', 'Ave': 'esp-ave',
      'Coelho': 'esp-coelho', 'Réptil': 'esp-reptil'
    };
    return mapa[especie] || 'esp-outro';
  }

  get totalTratamento(): number {
    return this.clientes.filter(c => c.status === 'Em tratamento').length;
  }

  contagemStatus(status: string): number {
    if (status === 'Todos') return this.clientes.length;
    return this.clientes.filter(c => c.status === status).length;
  }

  definirStatus(status: string): void {
    this.status = status;
    this.aplicarFiltros();
  }

  definirEspecie(especie: string): void {
    this.especie = this.especie === especie ? 'Todas' : especie;
    this.aplicarFiltros();
  }

  mostrarToast(texto: string, tipo: 'ok' | 'erro'): void {
    this.toast = { texto, tipo };
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toast = null, 3500);
  }

  fecharModais(): void {
    this.modalClienteAberto = false;
    this.modalProntuarioAberto = false;
    this.modalAgendarAberto = false;
    this.clienteSelecionado = null;
  }
}