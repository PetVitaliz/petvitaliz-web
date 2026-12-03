import { TPipe } from '../../../core/i18n/t.pipe';
import { Component, HostListener, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { cancelarVencidas } from '../../../core/utils/consultas-vencidas';
import { MSG_PALAVRAO, temPalavrao } from '../../../core/utils/palavroes';
import { PREFIXO_SERVICO, ServiceId, getService, servicoDaConsulta } from '../../../core/plan-coverage';
import { MODALIDADES, Prontuario, ProntuarioService, ResultadoValidacao } from '../../../core/services/prontuario.service';
import { SoNumerosDirective } from '../../../core/directives/filtro-campo.directive';
import { ProntuarioResumoComponent } from '../../../components/prontuario-resumo/prontuario-resumo.component';
import { PacienteDocumento, ProntuarioDocumentoComponent } from '../../../components/prontuario-documento/prontuario-documento.component';
import { baixarProntuarioPdf } from '../../../core/utils/prontuario-pdf';
import { IconePetComponent } from '../../../components/icone-pet/icone-pet.component';

export interface ConsultaFuncionario {
  id: number;
  idPet: number | null;
  servicoId: ServiceId;
  observacoesApi: string;
  hora: string;
  hora_fim: string;
  pet: string;
  especie: string;
  idade: string;
  sexo: string;
  peso: string;
  raca: string;
  nascimento: string;
  sobrePet: string;
  tutor: string;
  tutorEmail: string;
  tutorTelefone: string;
  motivo: string;
  status: string;
  data: string;
  tipo: string;
  podeIniciar: boolean;
  podeFinalizar: boolean;
  expirado: boolean;
}

type Periodo = 'hoje' | 'proximas' | 'todas';

@Component({
  selector: 'app-consultas-funcionario',
  standalone: true,
  imports: [TPipe, CommonModule, FormsModule, SoNumerosDirective, ProntuarioResumoComponent, ProntuarioDocumentoComponent, IconePetComponent],
  templateUrl: './consultas-funcionario.component.html',
  styleUrl: './consultas-funcionario.component.css'
})
export class ConsultasFuncionarioComponent implements OnInit {

  // Filtros aplicados na hora (sem botão "Aplicar")
  termoBusca = '';
  dataSelecionada = '';
  statusSelecionado = 'Todos';
  periodo: Periodo = 'todas';

  readonly filtrosStatus = [
    { valor: 'Todos', rotulo: 'Todos' },
    { valor: 'EM ESPERA', rotulo: 'Em espera' },
    { valor: 'EM ATENDIMENTO', rotulo: 'Em atendimento' },
    { valor: 'ATRASADO', rotulo: 'Atrasadas' },
    { valor: 'FINALIZADO', rotulo: 'Finalizadas' },
    { valor: 'CANCELADO', rotulo: 'Canceladas' }
  ];

  paginaAtual = 1;
  itensPorPagina = 6;

  consultas: ConsultaFuncionario[] = [];

  carregando = true;
  salvando = false;
  erroMensagem = '';

  // Prontuário
  modalProntuarioAberto = false;
  abaProntuario: 'ficha' | 'historico' | 'S' | 'O' | 'A' | 'P' = 'ficha';
  readonly modalidades = MODALIDADES;
  readonly abasSoap: { id: 'S' | 'O' | 'A' | 'P'; rotulo: string }[] = [
    { id: 'S', rotulo: 'Subjetivo' }, { id: 'O', rotulo: 'Objetivo' }, { id: 'A', rotulo: 'Avaliação' }, { id: 'P', rotulo: 'Plano' }
  ];
  validacao: ResultadoValidacao | null = null;
  salvoAs = '';
  finalizando = false;
  private timerAutosave: any = null;
  novoExame = '';
  // Adendo (só em registro finalizado)
  adendoConsultaId: number | null = null;
  adendoTexto = '';
  adendoMotivo = '';
  adendoErro = '';
  // Busca no histórico do pet
  buscaHistorico = '';
  anoHistorico = 'Todos';
  prontuarioForm: Prontuario | null = null;
  consultaDoProntuario: ConsultaFuncionario | null = null;
  avisoProntuario = '';
  erroProntuario = '';

  // Antecipar atendimento (iniciar antes do horário marcado)
  consultaParaAntecipar: ConsultaFuncionario | null = null;
  consultaParaCancelar: ConsultaFuncionario | null = null;

  // Motivo obrigatório para antecipar, reagendar ou cancelar (vai para o prontuário)
  motivoAcao = '';
  erroMotivo = '';
  private motivoAntecipacao = '';
  mensagemOk = '';

  // Reagendar
  consultaParaReagendar: ConsultaFuncionario | null = null;
  reagData = '';
  reagHora = '';
  reagIndisponiveis: string[] = [];
  reagErro = '';
  reagSalvando = false;
  readonly horariosDoDia = this.gerarHorarios();

  // Menu de três pontinhos (fica fixo na tela para não ser cortado pela tabela)
  menuAcoesId: number | null = null;
  menuAcoesPos = { top: 0, left: 0 };
  private antecipando = false;

  private readonly hojeStr = this.formatarDataISO(new Date());

  constructor(private http: HttpClient, private prontuarios: ProntuarioService) {}

  ngOnInit(): void {
    this.carregarConsultasDoBanco();
    this.carregarProfissional();
  }

  /** Nome e CRMV do funcionário logado: vão na assinatura do prontuário. */
  private carregarProfissional(): void {
    this.http.get<any>(`${environment.apiUrl}/funcionario/perfil-dados`, { withCredentials: true }).subscribe({
      next: (d) => this.prontuarios.definirProfissional({
        nome: `${d?.nome || ''} ${d?.sobrenome || ''}`.trim(),
        crmv: d?.crmv || ''
      }),
      error: () => { /* sem perfil: o prontuário pede o CRMV na hora de finalizar */ }
    });
  }

  carregarConsultasDoBanco(): void {
    this.erroMensagem = '';
    this.carregando = true;
    this.http.get<any>(`${environment.apiUrl}/funcionario/consultas`, { withCredentials: true }).subscribe({
      next: (res) => {
        this.carregando = false;
        if (res && res.consultas) {
          this.consultas = cancelarVencidas(res.consultas).map((c: any) => {
            const statusMapeado = this.normalizarStatus(c.status);
            const expirado = this.verificarSeExpirou(c.data_consulta, c.hora_fim);

            let statusFinal = statusMapeado;
            if (statusMapeado === 'EM ATENDIMENTO' && expirado) {
              statusFinal = 'ATRASADO';
            }

            return {
              id: c.id_consulta,
              idPet: c.pet?.id_pet ?? c.id_pet ?? null,
              servicoId: servicoDaConsulta(c),
              observacoesApi: c.observacoes || '',
              hora: c.hora_inicio,
              hora_fim: c.hora_fim,
              pet: c.pet?.nome || 'Paciente',
              especie: c.pet?.especie || 'Pet',
              idade: c.pet?.idade ? `${c.pet.idade} ano(s)` : 'Não informada',
              sexo: this.sexoRotulo(c.pet?.sexo),
              peso: c.pet?.peso ? `${c.pet.peso} kg` : '',
              raca: c.pet?.raca || c.pet?.outra_especie || '',
              nascimento: c.pet?.data_nascimento ? String(c.pet.data_nascimento).split('T')[0] : '',
              sobrePet: c.pet?.observacoes || c.pet?.bio || '',
              tutorEmail: c.pet?.usuario?.email || '',
              tutorTelefone: c.pet?.usuario?.telefone || '',
              tutor: c.pet?.usuario ? `${c.pet.usuario.nome} ${c.pet.usuario.sobrenome || ''}`.trim() : 'Não informado',
              motivo: getService(servicoDaConsulta(c))?.nome || 'Atendimento clínico',
              status: statusFinal,
              data: c.data_consulta ? c.data_consulta.split('T')[0] : '',
              tipo: this.definirTipoStatus(statusMapeado),
              podeIniciar: this.verificarJanelaInicio(c.data_consulta, c.hora_inicio),
              podeFinalizar: this.verificarJanelaTempo(c.data_consulta, c.hora_fim),
              expirado
            } as ConsultaFuncionario;
          });

          // Mantém o prontuário aberto atualizado depois de mudar o status
          if (this.consultaDoProntuario) {
            this.consultaDoProntuario = this.consultas.find(c => c.id === this.consultaDoProntuario!.id) || this.consultaDoProntuario;
          }
        }
      },
      error: (err) => {
        this.carregando = false;
        console.error('Erro ao buscar consultas:', err);
        this.erroMensagem = 'Não foi possível carregar suas consultas.';
      }
    });
  }

  verificarSeExpirou(dataConsulta: string, horaFim: string): boolean {
    if (!dataConsulta || !horaFim) return false;
    const agora = new Date();
    const dataStr = dataConsulta.split('T')[0];
    const [h, m] = horaFim.split(':').map(Number);
    const dataFimReal = new Date(`${dataStr}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`);

    return agora > dataFimReal && agora.toDateString() === dataFimReal.toDateString();
  }

  verificarJanelaInicio(dataConsulta: string, horaInicio: string): boolean {
    if (!dataConsulta || !horaInicio) return false;
    const agora = new Date();
    const dataStr = dataConsulta.split('T')[0];
    const [h, m] = horaInicio.split(':').map(Number);
    const dataInicioReal = new Date(`${dataStr}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`);

    return agora >= dataInicioReal;
  }

  verificarJanelaTempo(dataConsulta: string, horaFim: string): boolean {
    if (!dataConsulta || !horaFim) return false;
    const agora = new Date();
    const dataStr = dataConsulta.split('T')[0];
    const [h, m] = horaFim.split(':').map(Number);
    const dataFimReal = new Date(`${dataStr}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`);
    const limiteFim = new Date(dataFimReal.getTime() + 10 * 60 * 1000);

    return agora >= dataFimReal && agora <= limiteFim;
  }

  // ---------- Filtros ----------

  private filtrarSemStatus(): ConsultaFuncionario[] {
    const termo = this.termoBusca.trim().toLowerCase();

    return this.consultas.filter(c => {
      const matchBusca = !termo || c.pet.toLowerCase().includes(termo) || c.tutor.toLowerCase().includes(termo);
      const matchData = !this.dataSelecionada || c.data === this.dataSelecionada;

      let matchPeriodo = true;
      if (this.periodo === 'hoje') matchPeriodo = c.data === this.hojeStr;
      if (this.periodo === 'proximas') matchPeriodo = c.data >= this.hojeStr && c.status !== 'FINALIZADO' && c.status !== 'CANCELADO';

      return matchBusca && matchData && matchPeriodo;
    });
  }

  get consultasFiltradas(): ConsultaFuncionario[] {
    return this.filtrarSemStatus()
      .filter(c => this.statusSelecionado === 'Todos' || c.status === this.statusSelecionado)
      .sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora));
  }

  contarStatus(status: string): number {
    const base = this.filtrarSemStatus();
    return status === 'Todos' ? base.length : base.filter(c => c.status === status).length;
  }

  get totalHoje(): number { return this.consultas.filter(c => c.data === this.hojeStr).length; }
  get totalEmEspera(): number { return this.consultas.filter(c => c.status === 'EM ESPERA').length; }
  get totalEmAtendimento(): number { return this.consultas.filter(c => c.status === 'EM ATENDIMENTO' || c.status === 'ATRASADO').length; }
  get totalFinalizadas(): number { return this.consultas.filter(c => c.status === 'FINALIZADO').length; }

  get temFiltroAtivo(): boolean {
    return !!this.termoBusca || !!this.dataSelecionada || this.statusSelecionado !== 'Todos' || this.periodo !== 'todas';
  }

  aplicarFiltros(): void { this.paginaAtual = 1; }

  definirStatus(status: string): void {
    this.statusSelecionado = status;
    this.aplicarFiltros();
  }

  definirPeriodo(periodo: Periodo): void {
    this.periodo = periodo;
    if (periodo !== 'todas') this.dataSelecionada = '';
    this.aplicarFiltros();
  }

  filtrarHoje(): void {
    this.statusSelecionado = 'Todos';
    this.definirPeriodo('hoje');
  }

  limparBusca(): void {
    this.termoBusca = '';
    this.aplicarFiltros();
  }

  limparFiltros(): void {
    this.termoBusca = '';
    this.dataSelecionada = '';
    this.statusSelecionado = 'Todos';
    this.periodo = 'todas';
    this.aplicarFiltros();
  }

  // ---------- Paginação ----------

  get totalPaginas(): number { return Math.max(Math.ceil(this.consultasFiltradas.length / this.itensPorPagina), 1); }
  get paginas(): number[] { return Array.from({ length: this.totalPaginas }, (_, i) => i + 1); }
  get consultasPaginadas(): ConsultaFuncionario[] {
    const inicio = (this.paginaAtual - 1) * this.itensPorPagina;
    return this.consultasFiltradas.slice(inicio, inicio + this.itensPorPagina);
  }

  mudarPagina(p: number): void { this.paginaAtual = p; }

  // ---------- Ações ----------

  alterarStatus(consulta: ConsultaFuncionario, statusDestino: string, aoConcluir?: () => void): void {
    this.erroMensagem = '';
    let statusBanco = 'em_espera';
    if (statusDestino === 'EM ATENDIMENTO') statusBanco = 'em_andamento';
    if (statusDestino === 'FINALIZADO') statusBanco = 'finalizado';
    if (statusDestino === 'CANCELADO') statusBanco = 'cancelado';

    this.salvando = true;
    this.http.put(`${environment.apiUrl}/funcionario/consultas/atualizar/${consulta.id}`, { novoStatus: statusBanco }, { withCredentials: true })
      .subscribe({
        next: () => {
          this.salvando = false;
          aoConcluir?.();
          if (this.antecipando && statusDestino === 'EM ATENDIMENTO') {
            this.registrarAntecipacao(consulta);
          }
          this.antecipando = false;
          this.carregarConsultasDoBanco();
          // Ao iniciar, já abre o prontuário para o veterinário ir anotando
          if (statusDestino === 'EM ATENDIMENTO') {
            this.abrirProntuario({ ...consulta, status: 'EM ATENDIMENTO' });
          }
          if (statusDestino === 'FINALIZADO') {
            this.fecharProntuario();
          }
        },
        error: (err) => {
          this.salvando = false;
          this.erroMensagem = err.error?.mensagem || 'Fora da janela de alteração permitida.';
          if (this.antecipando) {
            this.erroMensagem = `Não foi possível antecipar: ${this.erroMensagem}`;
          }
          this.antecipando = false;
          // Se veio do prontuário, mostra o erro lá (o prontuário já ficou salvo)
          if (this.modalProntuarioAberto) {
            this.erroProntuario = `${this.erroMensagem} O prontuário foi salvo.`;
          }
        }
      });
  }

  // ---------- Prontuário ----------

  prontuarioDe(c: ConsultaFuncionario | null): Prontuario | null {
    return c ? this.prontuarios.obter(c.id) : null;
  }

  /** Registro finalizado e assinado? (exigido para concluir a consulta) */
  temProntuario(c: ConsultaFuncionario | null): boolean {
    return this.prontuarios.finalizado(this.prontuarioDe(c));
  }

  /** Só dá para escrever com a consulta iniciada e o registro ainda em rascunho. */
  podeEditarProntuario(c: ConsultaFuncionario | null): boolean {
    return !!c && (c.status === 'EM ATENDIMENTO' || c.status === 'ATRASADO') && !this.temProntuario(c);
  }

  abrirProntuario(c: ConsultaFuncionario, aviso = ''): void {
    this.consultaDoProntuario = c;
    const existente = this.prontuarioDe(c);
    this.prontuarioForm = JSON.parse(JSON.stringify(existente || this.prontuarios.novo({
      idConsulta: c.id, idPet: c.idPet, pet: c.pet, tutor: c.tutor, data: c.data, hora: c.hora,
      modalidade: this.modalidadeDoServico(c)
    })));
    this.avisoProntuario = aviso;
    this.erroProntuario = '';
    this.salvoAs = '';
    this.fecharAdendo();
    this.buscaHistorico = '';
    this.anoHistorico = 'Todos';
    // Rascunho criado antes de ter CRMV: usa o do perfil (ou o de teste)
    if (this.prontuarioForm && this.prontuarioForm.status === 'rascunho' && !this.prontuarioForm.responsavel?.crmv) {
      this.prontuarioForm.responsavel = this.prontuarios.profissionalAtual();
    }
    this.validacao = this.prontuarioForm ? this.prontuarios.validar(this.prontuarioForm) : null;
    // Consulta em andamento abre direto no S; as outras abrem na ficha do pet
    this.ultimoPasso = 'S';
    this.abaProntuario = this.podeEditarProntuario(c) ? 'S' : 'ficha';
    this.modalProntuarioAberto = true;
  }

  fecharProntuario(): void {
    // Rascunho nunca se perde: salva ao fechar
    if (this.prontuarioForm && this.podeEditarProntuario(this.consultaDoProntuario)) {
      this.salvarRascunhoAgora();
    }
    clearTimeout(this.timerAutosave);
    this.modalProntuarioAberto = false;
    this.prontuarioForm = null;
    this.consultaDoProntuario = null;
    this.avisoProntuario = '';
    this.erroProntuario = '';
    this.validacao = null;
  }

  irParaAba(aba: 'S' | 'O' | 'A' | 'P' | 'geral'): void {
    if (aba !== 'geral') this.abaProntuario = aba;
  }

  private ultimoPasso: 'S' | 'O' | 'A' | 'P' = 'S';

  /** Volta para a etapa onde o veterinário parou. */
  irParaConsulta(): void {
    this.abaProntuario = this.ultimoPasso;
  }

  indicePasso(): number {
    return this.abasSoap.findIndex(a => a.id === this.abaProntuario);
  }

  /** Avança (+1) ou volta (-1) uma etapa do S/O/A/P. */
  passo(dir: number): void {
    const i = this.indicePasso() + dir;
    if (i >= 0 && i < this.abasSoap.length) {
      this.abaProntuario = this.abasSoap[i].id;
      this.ultimoPasso = this.abasSoap[i].id;
      this.salvarRascunhoAgora();
      document.querySelector('.corpo-prontuario')?.scrollTo({ top: 0 });
    }
  }

  ehAbaSoap(): boolean {
    return ['S', 'O', 'A', 'P'].includes(this.abaProntuario);
  }

  /** Chamado a cada digitação no formulário: salva o rascunho 1,5 s depois da última tecla. */
  agendarAutosave(): void {
    if (!this.prontuarioForm) return;
    this.validacao = this.prontuarios.validar(this.prontuarioForm);
    // Resolveu o que faltava: some o aviso antigo
    if (this.validacao.ok) this.erroProntuario = '';
    clearTimeout(this.timerAutosave);
    this.timerAutosave = setTimeout(() => this.salvarRascunhoAgora(), 1500);
  }

  private salvarRascunhoAgora(): void {
    if (!this.prontuarioForm || !this.podeEditarProntuario(this.consultaDoProntuario)) return;
    clearTimeout(this.timerAutosave);
    this.prontuarios.salvarRascunho(this.prontuarioForm);
    const d = new Date();
    this.salvoAs = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  itensFaltando(): number {
    return this.validacao ? this.validacao.itens.filter(i => !i.ok).length : 0;
  }

  /** Valida, assina e conclui a consulta. Depois disso o texto não muda mais. */
  async finalizarEAssinar(): Promise<void> {
    const c = this.consultaDoProntuario;
    if (!this.prontuarioForm || !c || this.finalizando) return;
    this.validacao = this.prontuarios.validar(this.prontuarioForm);
    if (!this.validacao.ok) {
      const primeiro = this.validacao.itens.find(i => !i.ok);
      if (primeiro && primeiro.aba !== 'geral') this.abaProntuario = primeiro.aba;
      const faltando = this.validacao.itens.filter(i => !i.ok).map(i => i.rotulo);
      this.erroProntuario = this.validacao.erro
        || `Para finalizar, falta preencher: ${faltando.join('; ')}.`;
      return;
    }
    if (this.validacao.avisos.some(a => a.includes('fora da faixa'))
      && !window.confirm(`Confira antes de assinar:\n\n${this.validacao.avisos.join('\n')}\n\nFinalizar mesmo assim?`)) {
      return;
    }
    this.finalizando = true;
    clearTimeout(this.timerAutosave);
    const r = await this.prontuarios.finalizar(this.prontuarioForm);
    this.finalizando = false;
    if (!r.ok) {
      this.erroProntuario = r.validacao.erro || 'Não foi possível finalizar. Tente de novo.';
      return;
    }
    this.prontuarioForm = r.registro;
    this.erroProntuario = '';
    this.alterarStatus(c, 'FINALIZADO');
  }

  // Listas do formulário (P e O)
  adicionarExame(): void {
    const nome = this.novoExame.trim();
    if (!this.prontuarioForm || !nome) return;
    this.prontuarioForm.objetivo.examesSolicitados.push(nome);
    this.novoExame = '';
    this.agendarAutosave();
  }

  removerExame(i: number): void {
    this.prontuarioForm?.objetivo.examesSolicitados.splice(i, 1);
    this.agendarAutosave();
  }

  adicionarProcedimento(): void {
    this.prontuarioForm?.plano.procedimentos.push({
      descricao: '', realizadoEm: new Date().toISOString(), profissional: this.prontuarios.profissionalAtual()
    });
    this.agendarAutosave();
  }

  adicionarPrescricao(): void {
    this.prontuarioForm?.plano.prescricoes.push({ medicamento: '', dose: '', via: '', frequencia: '', duracao: '' });
    this.agendarAutosave();
  }

  adicionarVacina(): void {
    this.prontuarioForm?.plano.imunizacoes.push({
      vacina: '', fabricante: '', lote: '', aplicadaEm: new Date().toISOString(), proximaDose: '',
      profissional: this.prontuarios.profissionalAtual()
    });
    this.agendarAutosave();
  }

  removerItem(lista: unknown[], i: number): void {
    lista.splice(i, 1);
    this.agendarAutosave();
  }

  horaDe(iso: string): string {
    const d = new Date(iso);
    return isNaN(d.getTime()) ? '' : `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  private modalidadeDoServico(c: ConsultaFuncionario): 'clinica' | 'domicilio' | 'teleorientacao' | 'emergencia' {
    const id = String(c.servicoId || '').toLowerCase();
    if (id.includes('tele')) return 'teleorientacao';
    if (id.includes('emerg')) return 'emergencia';
    return 'clinica';
  }

  // ---------- Adendo ----------

  abrirAdendo(idConsulta: number): void {
    this.adendoConsultaId = idConsulta;
    this.adendoTexto = '';
    this.adendoMotivo = '';
    this.adendoErro = '';
  }

  fecharAdendo(): void {
    this.adendoConsultaId = null;
    this.adendoErro = '';
  }

  salvarAdendo(): void {
    const id = this.adendoConsultaId;
    if (id == null) return;
    const r = this.prontuarios.adicionarAdendo(id, this.adendoTexto, this.adendoMotivo);
    if (!r.ok) {
      this.adendoErro = r.erro;
      return;
    }
    if (this.consultaDoProntuario?.id === id) this.prontuarioForm = r.registro;
    this.fecharAdendo();
  }

  // ---------- Iniciar / antecipar ----------

  /** Em espera e ainda antes do horário (hoje ou outro dia): só dá para antecipar. */
  ehAntecipacao(c: ConsultaFuncionario | null): boolean {
    return !!c && c.status === 'EM ESPERA' && !c.podeIniciar;
  }

  /** Já chegou o horário: botão Iniciar normal. */
  podeIniciarAgora(c: ConsultaFuncionario | null): boolean {
    return !!c && c.status === 'EM ESPERA' && c.podeIniciar;
  }

  quandoMarcada(c: ConsultaFuncionario): string {
    return c.data === this.hojeStr ? `hoje às ${c.hora}` : `${this.formatarData(c.data)} às ${c.hora}`;
  }

  /** Antecipou: o prontuário passa a ter o dia e o horário reais do atendimento. */
  private registrarAntecipacao(c: ConsultaFuncionario): void {
    const agora = new Date();
    const hora = `${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}`;
    const base = this.prontuarioDe(c) || this.prontuarios.novo({
      idConsulta: c.id, idPet: c.idPet, pet: c.pet, tutor: c.tutor, data: c.data, hora: c.hora,
      modalidade: this.modalidadeDoServico(c)
    });
    const atualizado = this.prontuarios.marcarAntecipacao(base, this.hojeStr, hora);
    this.prontuarios.registrarOcorrencia(atualizado, {
      tipo: 'antecipada',
      motivo: this.motivoAntecipacao,
      detalhe: `Era ${this.quandoMarcada(c)} · iniciada hoje às ${hora}`
    });
    this.motivoAntecipacao = '';
    this.mensagemOk = `Consulta de ${c.pet} antecipada para hoje às ${hora}.`;
  }

  /** Grava uma ação com motivo no prontuário da consulta. */
  private registrarNoProntuario(c: ConsultaFuncionario, tipo: 'reagendada' | 'cancelada', motivo: string, detalhe: string): void {
    const base = this.prontuarioDe(c) || this.prontuarios.novo({
      idConsulta: c.id, idPet: c.idPet, pet: c.pet, tutor: c.tutor, data: c.data, hora: c.hora,
      modalidade: this.modalidadeDoServico(c)
    });
    this.prontuarios.registrarOcorrencia(base, { tipo, motivo, detalhe });
  }

  /** Confere o motivo digitado. Devolve o texto limpo ou null (e mostra o erro). */
  private motivoValido(): string | null {
    const texto = this.motivoAcao.trim();
    if (texto.length < 5) {
      this.erroMotivo = 'Explique o motivo (pelo menos 5 caracteres).';
      return null;
    }
    if (temPalavrao(texto)) {
      this.erroMotivo = MSG_PALAVRAO;
      return null;
    }
    this.erroMotivo = '';
    return texto;
  }

  /** Tem anotação clínica ou ação registrada (antecipada, reagendada, cancelada)? */
  temRegistro(c: ConsultaFuncionario | null): boolean {
    return this.prontuarios.temRegistro(this.prontuarioDe(c));
  }

  /** Dia e hora reais (se foi antecipada, vale o que está no prontuário). */
  dataReal(c: ConsultaFuncionario): string {
    const p = this.prontuarioDe(c);
    return p?.antecipadaDe ? p.data : c.data;
  }

  horaReal(c: ConsultaFuncionario): string {
    const p = this.prontuarioDe(c);
    return p?.antecipadaDe ? p.hora : c.hora;
  }

  /** Dia e hora em que a consulta estava marcada antes de ser antecipada. */
  marcadaOriginal(c: ConsultaFuncionario): string {
    const original = this.prontuarioDe(c)?.antecipadaDe || '';
    const [data, hora] = original.split(' ');
    return data ? `${this.formatarData(data)}${hora ? ' às ' + hora : ''}` : `${this.formatarData(c.data)} às ${c.hora}`;
  }

  /** Dados do paciente para o documento do prontuário. */
  pacienteDoc(c: ConsultaFuncionario): PacienteDocumento {
    return {
      nome: c.pet,
      especie: this.capitalizar(c.especie),
      raca: c.raca,
      sexo: c.sexo,
      idade: this.idadePelaData(c.nascimento) || (c.idade !== 'Não informada' ? c.idade : ''),
      tutor: c.tutor,
      tutorContato: [c.tutorTelefone, c.tutorEmail].filter(Boolean).join(' · ')
    };
  }

  baixarPdfHistorico(c: ConsultaFuncionario): void {
    const p = this.prontuarioDe(c);
    if (!p) return;
    const d = this.pacienteDoc(c);
    baixarProntuarioPdf({ nome: d.nome, especie: d.especie, raca: d.raca, sexo: d.sexo, idade: d.idade, peso: c.peso, tutor: d.tutor }, [p]);
  }

  foiAntecipada(c: ConsultaFuncionario): boolean {
    return !!this.prontuarioDe(c)?.antecipadaDe;
  }

  // ---------- Reagendar ----------

  pedirReagendamento(c: ConsultaFuncionario): void {
    this.menuAcoesId = null;
    this.consultaParaReagendar = c;
    this.reagData = '';
    this.reagHora = '';
    this.reagIndisponiveis = [];
    this.reagErro = '';
    this.motivoAcao = '';
    this.erroMotivo = '';
  }

  fecharReagendamento(): void {
    if (this.reagSalvando) return;
    this.consultaParaReagendar = null;
  }

  escolherDataReagendamento(data: string): void {
    this.reagData = data;
    this.reagHora = '';
    this.reagErro = '';
    this.reagIndisponiveis = [];
    const c = this.consultaParaReagendar;
    if (!c || !data) return;
    const servico = getService(c.servicoId)?.servicoApi || 'veterinario';
    this.http.get<any>(`${environment.apiUrl}/funcionario/agendamento/horarios`, {
      params: { servico, data }, withCredentials: true
    }).subscribe({
      next: (res) => {
        if (this.reagData !== data) return;
        this.reagIndisponiveis = res?.profissionais === 0 ? [...this.horariosDoDia] : (res?.indisponiveis || []);
      },
      error: () => { this.reagIndisponiveis = []; }
    });
  }

  horarioReagIndisponivel(hora: string): boolean {
    if (!this.reagData) return true;
    if (this.reagIndisponiveis.includes(hora)) return true;
    // Hoje: não deixa escolher horário que já passou
    if (this.reagData === this.hojeStr) {
      const agora = new Date();
      const [h, m] = hora.split(':').map(Number);
      return h * 60 + m <= agora.getHours() * 60 + agora.getMinutes();
    }
    return false;
  }

  get hojeIso(): string { return this.hojeStr; }

  confirmarReagendamento(): void {
    const c = this.consultaParaReagendar;
    if (!c) return;
    if (!this.reagData || !this.reagHora) {
      this.reagErro = 'Escolha o novo dia e o horário.';
      return;
    }
    if (this.reagData === c.data && this.reagHora === c.hora) {
      this.reagErro = 'Escolha um dia ou horário diferente do atual.';
      return;
    }
    if (c.idPet == null) {
      this.reagErro = 'A consulta veio sem o identificador do pet (id_pet). Não dá para reagendar.';
      return;
    }
    const motivo = this.motivoValido();
    if (!motivo) return;
    const novoDia = this.formatarData(this.reagData);
    const novaHora = this.reagHora;

    const servico = getService(c.servicoId);
    const obsOriginal = c.observacoesApi && c.observacoesApi.startsWith(PREFIXO_SERVICO)
      ? c.observacoesApi
      : `${PREFIXO_SERVICO}${servico.nome}.${c.observacoesApi ? ' ' + c.observacoesApi : ''}`;
    const payload = {
      servico: servico.servicoApi,
      tipo_servico: servico.id,
      id_pet: c.idPet,
      data_consulta: this.reagData,
      hora_inicio: this.reagHora,
      observacoes: `${obsOriginal} Reagendada de ${this.formatarData(c.data)} ${c.hora}. Motivo: ${motivo}`.slice(0, 500)
    };

    this.reagSalvando = true;
    this.reagErro = '';
    // 1) cria a consulta no novo horário  2) cancela a antiga
    this.http.post<any>(`${environment.apiUrl}/funcionario/agendamento`, payload, { withCredentials: true }).subscribe({
      next: () => {
        this.registrarNoProntuario(c, 'reagendada', motivo, `De ${this.quandoMarcada(c)} para ${novoDia} às ${novaHora}`);
        this.http.put(`${environment.apiUrl}/funcionario/consultas/atualizar/${c.id}`, { novoStatus: 'cancelado' }, { withCredentials: true }).subscribe({
          next: () => this.terminarReagendamento(`Consulta de ${c.pet} reagendada para ${this.formatarData(this.reagData)} às ${this.reagHora}.`),
          error: (err) => {
            this.terminarReagendamento('');
            this.erroMensagem = `A nova consulta foi marcada, mas a antiga (${this.formatarData(c.data)} ${c.hora}) não pôde ser cancelada: `
              + (err.error?.mensagem || 'tente cancelar pelo menu ⋮.');
          }
        });
      },
      error: (err) => {
        this.reagSalvando = false;
        this.reagErro = err.error?.mensagem || 'Não foi possível marcar o novo horário.';
        if (err.status === 409) this.escolherDataReagendamento(this.reagData);
      }
    });
  }

  private terminarReagendamento(mensagem: string): void {
    this.reagSalvando = false;
    this.consultaParaReagendar = null;
    this.mensagemOk = mensagem;
    this.carregarConsultasDoBanco();
  }

  private gerarHorarios(): string[] {
    const lista: string[] = [];
    for (let min = 8 * 60; min <= 20 * 60; min += 30) {
      lista.push(`${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`);
    }
    return lista;
  }

  // ---------- Menu de ações (⋮) ----------

  temMenuAcoes(c: ConsultaFuncionario): boolean {
    return c.status === 'EM ESPERA';
  }

  abrirMenuAcoes(c: ConsultaFuncionario, evento: MouseEvent): void {
    evento.stopPropagation();
    if (this.menuAcoesId === c.id) {
      this.menuAcoesId = null;
      return;
    }
    const r = (evento.currentTarget as HTMLElement).getBoundingClientRect();
    const largura = 220;
    const alturaMenu = 150;
    const cabeEmbaixo = r.bottom + 6 + alturaMenu < window.innerHeight;
    this.menuAcoesPos = {
      top: cabeEmbaixo ? r.bottom + 6 : r.top - 6 - alturaMenu,
      left: Math.max(8, r.right - largura)
    };
    this.menuAcoesId = c.id;
  }

  @HostListener('document:click')
  @HostListener('window:resize')
  @HostListener('window:scroll')
  fecharMenuAcoes(): void {
    this.menuAcoesId = null;
  }

  @HostListener('document:keydown.escape')
  aoApertarEsc(): void {
    this.menuAcoesId = null;
  }

  get consultaDoMenu(): ConsultaFuncionario | null {
    return this.consultas.find(c => c.id === this.menuAcoesId) || null;
  }

  // ---------- Cancelar ----------

  pedirCancelamento(c: ConsultaFuncionario): void {
    this.menuAcoesId = null;
    this.motivoAcao = '';
    this.erroMotivo = '';
    this.consultaParaCancelar = c;
  }

  confirmarCancelamento(): void {
    const c = this.consultaParaCancelar;
    if (!c) return;
    const motivo = this.motivoValido();
    if (!motivo) return;
    this.consultaParaCancelar = null;
    this.alterarStatus(c, 'CANCELADO', () => {
      this.registrarNoProntuario(c, 'cancelada', motivo, `Estava marcada para ${this.quandoMarcada(c)}`);
      this.mensagemOk = `Consulta de ${c.pet} cancelada.`;
    });
  }

  voltarCancelamento(): void {
    this.consultaParaCancelar = null;
  }

  /** Iniciar no horário vai direto; antes do horário pede confirmação. */
  pedirInicio(c: ConsultaFuncionario): void {
    this.menuAcoesId = null;
    if (this.ehAntecipacao(c)) {
      this.motivoAcao = '';
      this.erroMotivo = '';
      this.consultaParaAntecipar = c;
      return;
    }
    this.alterarStatus(c, 'EM ATENDIMENTO');
  }

  confirmarAntecipacao(): void {
    const c = this.consultaParaAntecipar;
    if (!c) return;
    const motivo = this.motivoValido();
    if (!motivo) return;
    this.consultaParaAntecipar = null;
    this.motivoAntecipacao = motivo;
    this.antecipando = true;
    this.alterarStatus(c, 'EM ATENDIMENTO');
  }

  cancelarAntecipacao(): void {
    this.consultaParaAntecipar = null;
  }

  /** Concluir exige o prontuário finalizado e assinado. */
  concluir(c: ConsultaFuncionario): void {
    if (!this.temProntuario(c)) {
      this.abrirProntuario(c, 'Preencha e assine o prontuário para concluir a consulta.');
      return;
    }
    this.alterarStatus(c, 'FINALIZADO');
  }

  // ---------- Apresentação ----------

  inicialPet(consulta: ConsultaFuncionario): string { return consulta.pet ? consulta.pet.charAt(0).toUpperCase() : 'P'; }

  ehHoje(data: string): boolean { return data === this.hojeStr; }

  pillClasse(status: string): string {
    switch (status) {
      case 'FINALIZADO': return 'pill-ok';
      case 'ATRASADO': return 'pill-danger';
      case 'EM ATENDIMENTO': return 'pill-info';
      case 'EM ESPERA': return 'pill-warn';
      case 'CANCELADO': return 'pill-danger';
      default: return 'pill-muted';
    }
  }

  statusRotulo(status: string): string {
    switch (status) {
      case 'EM ESPERA': return 'Em espera';
      case 'EM ATENDIMENTO': return 'Em atendimento';
      case 'ATRASADO': return 'Atrasada';
      case 'FINALIZADO': return 'Finalizada';
      case 'CANCELADO': return 'Cancelada';
      default: return status.charAt(0) + status.slice(1).toLowerCase();
    }
  }

  private definirTipoStatus(status: string): string {
    if (status === 'FINALIZADO') return 'green';
    if (status === 'EM ATENDIMENTO') return 'blue';
    return 'gray';
  }

  public normalizarStatus(status: string): string {
    if (!status) return 'PENDENTE';
    const st = status.trim().toUpperCase();
    if (st === 'EM_ESPERA') return 'EM ESPERA';
    if (st === 'EM_ANDAMENTO' || st === 'EM_ENDAMENTO' || st === 'EM ANDAMENTO') return 'EM ATENDIMENTO';
    if (st.startsWith('CANCEL')) return 'CANCELADO';
    return st;
  }

  formatarData(data: string): string {
    if (!data) return '';
    const [ano, mes, dia] = data.split('-');
    return `${dia}/${mes}/${ano}`;
  }

  private formatarDataISO(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  /** Todas as consultas do mesmo pet (inclusive a aberta), da mais recente para a mais antiga */
  historicoDoPet(c: ConsultaFuncionario | null): ConsultaFuncionario[] {
    if (!c) return [];
    const mesmoPet = (o: ConsultaFuncionario) =>
      (c.idPet != null && o.idPet === c.idPet) ||
      (c.idPet == null && o.pet === c.pet && o.tutor === c.tutor);
    return this.consultas
      .filter(o => o.id === c.id || mesmoPet(o))
      .sort((a, b) => (b.data + b.hora).localeCompare(a.data + a.hora));
  }

  /** Linha curta do cabeçalho: espécie · idade · tutor */
  resumoPet(c: ConsultaFuncionario): string {
    const idade = this.idadePelaData(c.nascimento) || (c.idade !== 'Não informada' ? c.idade : '');
    return [this.capitalizar(c.especie), idade, `Tutor: ${c.tutor}`].filter(Boolean).join(' · ');
  }

  /** Dados do pet para a ficha (só o que estiver preenchido) */
  dadosPet(c: ConsultaFuncionario): { rotulo: string; valor: string }[] {
    const idade = this.idadePelaData(c.nascimento) || (c.idade !== 'Não informada' ? c.idade : '');
    return [
      { rotulo: 'Espécie', valor: this.capitalizar(c.especie) },
      { rotulo: 'Raça', valor: c.raca },
      { rotulo: 'Sexo', valor: c.sexo },
      { rotulo: 'Idade', valor: idade },
      { rotulo: 'Nascimento', valor: c.nascimento ? this.formatarData(c.nascimento) : '' },
      { rotulo: 'Peso', valor: c.peso },
      { rotulo: 'Último peso', valor: this.ultimoPeso(c) },
      { rotulo: 'Consultas', valor: String(this.historicoDoPet(c).length) }
    ].filter(d => !!d.valor);
  }

  diaDoMes(data: string): string {
    return data ? data.split('-')[2] : '';
  }

  /** "DEZ" para o calendarinho do histórico. */
  mesCurto(data: string): string {
    const meses = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
    const mes = Number((data || '').split('-')[1]);
    return mes ? meses[mes - 1] : '';
  }

  mesAbreviado(data: string): string {
    const meses = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
    const [ano, mes] = (data || '').split('-');
    return mes ? `${meses[Number(mes) - 1]} ${ano}` : '';
  }

  private capitalizar(t: string): string {
    return t ? t.charAt(0).toUpperCase() + t.slice(1) : '';
  }

  /** Peso anotado na consulta mais recente que tem peso */
  ultimoPeso(c: ConsultaFuncionario): string {
    const todas = this.historicoDoPet(c)
      .map(o => this.prontuarioDe(o))
      .filter((p): p is Prontuario => !!p && !!p.objetivo.sinais.pesoKg)
      .sort((a, b) => (b.data + b.hora).localeCompare(a.data + a.hora));
    return todas.length ? `${todas[0].objetivo.sinais.pesoKg} kg (${this.formatarData(todas[0].data)})` : '';
  }

  // ---------- Busca no histórico ----------

  private readonly mesesExtenso = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

  /** Anos que aparecem no histórico do pet (mais recente primeiro). */
  anosHistorico(c: ConsultaFuncionario | null): string[] {
    const anos = new Set(this.historicoDoPet(c).map(h => this.dataReal(h).slice(0, 4)).filter(Boolean));
    return ['Todos', ...Array.from(anos).sort((a, b) => b.localeCompare(a))];
  }

  /**
   * Histórico filtrado pela busca: aceita dia (14/08/2026 ou 14/08), mês (maio, 05/2026),
   * ano e palavras do prontuário (vacina, otite...). Várias palavras = todas precisam bater.
   */
  historicoFiltrado(c: ConsultaFuncionario | null): ConsultaFuncionario[] {
    const termos = this.prontuarios.normalizar(this.buscaHistorico).split(/\s+/).filter(Boolean);
    return this.historicoDoPet(c).filter(h => {
      const data = this.dataReal(h);
      if (this.anoHistorico !== 'Todos' && !data.startsWith(this.anoHistorico)) return false;
      if (!termos.length) return true;
      const [ano, mes, dia] = data.split('-');
      const texto = this.prontuarios.normalizar([
        `${dia}/${mes}/${ano}`, `${dia}/${mes}`, `${mes}/${ano}`, this.mesesExtenso[Number(mes) - 1] || '', ano,
        h.motivo, this.statusRotulo(h.status)
      ].join(' ')) + ' ' + this.prontuarios.textoBusca(this.prontuarioDe(h));
      return termos.every(t => texto.includes(t));
    });
  }

  historicoAberto: number | null = null;

  alternarHistorico(id: number): void {
    this.historicoAberto = this.historicoAberto === id ? null : id;
    this.fecharAdendo();
  }

  /** Título curto da linha do histórico: diagnóstico, senão procedimento, senão queixa. */
  tituloHistorico(h: ConsultaFuncionario): string {
    const p = this.prontuarioDe(h);
    return p && this.prontuarios.temRegistro(p) ? this.prontuarios.titulo(p) : 'Sem anotações';
  }

  veterinarioDe(h: ConsultaFuncionario): string {
    return this.prontuarioDe(h)?.responsavel?.nome || '';
  }

  limparBuscaHistorico(): void {
    this.buscaHistorico = '';
    this.anoHistorico = 'Todos';
  }

  idadePelaData(iso: string): string {
    if (!iso) return '';
    const nasc = new Date(`${iso}T00:00:00`);
    if (isNaN(nasc.getTime())) return '';
    const hoje = new Date();
    let meses = (hoje.getFullYear() - nasc.getFullYear()) * 12 + (hoje.getMonth() - nasc.getMonth());
    if (hoje.getDate() < nasc.getDate()) meses--;
    if (meses < 12) return `${Math.max(meses, 0)} ${meses === 1 ? 'mês' : 'meses'}`;
    const anos = Math.floor(meses / 12);
    return `${anos} ${anos === 1 ? 'ano' : 'anos'}`;
  }

  private sexoRotulo(sexo: any): string {
    const s = String(sexo || '').trim().toLowerCase();
    if (s === 'm' || s.startsWith('mac')) return 'Macho';
    if (s === 'f' || s.startsWith('fem')) return 'Fêmea';
    return '';
  }
}