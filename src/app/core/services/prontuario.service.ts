import { Injectable } from '@angular/core';
import { temPalavrao } from '../utils/palavroes';
import { environment } from '../../environments/environment';

/**
 * CRMV FALSO SÓ PARA TESTES: usado quando o perfil do funcionário não tem CRMV.
 * Só vale fora de produção (environment.production === false). Apague antes de publicar.
 */
const CRMV_TESTE = 'SP-48213';

/*
 * Prontuário médico-veterinário (um registro por consulta, organizado em SOAP).
 *
 * Referências:
 *  - Resolução CFMV nº 1.321/2020, art. 2º, VIII: documento datado, sem rasuras ou emendas,
 *    assinado por médico-veterinário, em ordem cronológica.
 *  - Mesma resolução, art. 9º, I a X: o que cada atendimento precisa registrar.
 *  - Resolução CFMV nº 1.653/2025: cópia ao tutor e prazos.
 *
 * Regras principais:
 *  - O registro nasce como 'rascunho' quando a consulta é iniciada e só o veterinário edita.
 *  - finalizar() valida, grava data/hora e um hash do conteúdo. Depois disso nada muda.
 *  - Correções entram como adendos (só acrescenta). Ocorrências também só acrescentam.
 *  - O vínculo com o pet é só pelo idPet (nunca pelo nome).
 *
 * POR ENQUANTO fica salvo no navegador (localStorage). Quando a API existir, troque só os
 * métodos ler()/gravar() pelas rotas descritas no documento da lógica.
 */

export type StatusRegistro = 'rascunho' | 'finalizado';
export type Modalidade = 'clinica' | 'domicilio' | 'teleorientacao' | 'emergencia';

export interface Profissional {
  nome: string;
  crmv: string;              // ex.: "SP-12345"  (art. 3º, IV)
}

/** Ação feita na consulta, com o motivo que o profissional escreveu. */
export interface OcorrenciaConsulta {
  tipo: 'antecipada' | 'reagendada' | 'cancelada';
  motivo: string;
  detalhe: string;           // ex.: "Era 05/12/2026 às 17:00 · iniciada às 10:15"
  em: string;                // ISO
  por: string;               // nome de quem fez
}

/** Sinais vitais (art. 9º, IV). Ficam como texto porque vêm direto dos campos do formulário. */
export interface SinaisVitais {
  pesoKg: string;
  temperaturaC: string;
  frequenciaCardiaca: string;      // bpm
  frequenciaRespiratoria: string;  // mpm
  tpcSegundos: string;             // tempo de preenchimento capilar
  mucosas: string;
  desidratacao: string;
  escoreCorporal: string;          // 1 a 9
  estadoGeral: string;
  /** Quando não deu para medir peso/temperatura (animal agressivo, teleorientação...) */
  motivoSemMedida: string;
}

export interface Procedimento {    // art. 9º, VIII
  descricao: string;
  realizadoEm: string;             // ISO
  profissional: Profissional;
}

export interface Prescricao {
  medicamento: string;
  dose: string;
  via: string;
  frequencia: string;
  duracao: string;
}

export interface Imunizacao {      // art. 9º, IX
  vacina: string;
  fabricante: string;
  lote: string;
  aplicadaEm: string;              // ISO
  proximaDose: string;             // AAAA-MM-DD
  profissional: Profissional;
}

export interface Anexo {           // art. 9º, X (envio depende do backend)
  nome: string;
  tipo: 'laudo_laboratorial' | 'laudo_imagem' | 'termo' | 'outro';
  url: string;
  enviadoEm: string;
  enviadoPor: string;
}

export interface Adendo {          // correção sem rasura
  texto: string;
  motivo: string;
  em: string;
  por: Profissional;
}

export interface RegistroAtendimento {
  versao: 2;
  idConsulta: number;
  idPet: number | null;
  pet: string;
  tutor: string;
  status: StatusRegistro;

  // art. 9º, I e II
  data: string;                    // AAAA-MM-DD (dia real do atendimento)
  hora: string;                    // HH:MM
  modalidade: Modalidade;
  local: string;
  responsavel: Profissional;

  subjetivo: {                     // S · art. 9º, III
    queixaPrincipal: string;
    historico: string;
    medicamentosEmUso: string;
  };
  objetivo: {                      // O · art. 9º, IV e V
    sinais: SinaisVitais;
    exameFisico: string;
    examesSolicitados: string[];
    resultadosExames: string;
  };
  avaliacao: {                     // A · art. 9º, VI
    diagnosticoPresuntivo: string;
    diagnosticoConclusivo: string;
    diferenciais: string;
  };
  plano: {                         // P · art. 9º, VII a IX
    procedimentos: Procedimento[];
    prescricoes: Prescricao[];
    imunizacoes: Imunizacao[];
    orientacoes: string;
    retornoEm: string;             // AAAA-MM-DD
  };

  anexos: Anexo[];
  ocorrencias: OcorrenciaConsulta[];
  adendos: Adendo[];

  criadoEm: string;
  atualizadoEm: string;
  finalizadoEm?: string;
  hashFinalizacao?: string;
  /** Data e hora originais quando a consulta foi antecipada (AAAA-MM-DD HH:MM) */
  antecipadaDe?: string;
  /** Veio do formato antigo (antes do SOAP) */
  migrado?: boolean;
}

/** Nome antigo, mantido para não quebrar imports. */
export type Prontuario = RegistroAtendimento;

export interface ItemValidacao {
  rotulo: string;
  ok: boolean;
  aba: 'S' | 'O' | 'A' | 'P' | 'geral';
}

export interface ResultadoValidacao {
  ok: boolean;
  itens: ItemValidacao[];
  /** Valores fora da faixa comum: não bloqueiam, só pedem atenção */
  avisos: string[];
  erro: string;
}

export interface AvisoProntuario {
  tipo: 'retorno' | 'vacina' | 'prontuario';
  data: string;
  idPet: number;
  icone: string;
  tom: 'azul' | 'verde' | 'amarelo';
  titulo: string;
  texto: string;
  rota: string;
}

export const MODALIDADES: { valor: Modalidade; rotulo: string }[] = [
  { valor: 'clinica', rotulo: 'Presencial na clínica' },
  { valor: 'domicilio', rotulo: 'Domicílio' },
  { valor: 'teleorientacao', rotulo: 'Teleorientação' },
  { valor: 'emergencia', rotulo: 'Emergência' }
];

const FAIXAS: { campo: keyof SinaisVitais; rotulo: string; min: number; max: number; unidade: string }[] = [
  { campo: 'pesoKg', rotulo: 'Peso', min: 0.05, max: 120, unidade: 'kg' },
  { campo: 'temperaturaC', rotulo: 'Temperatura', min: 30, max: 45, unidade: '°C' },
  { campo: 'frequenciaCardiaca', rotulo: 'FC', min: 20, max: 300, unidade: 'bpm' },
  { campo: 'frequenciaRespiratoria', rotulo: 'FR', min: 5, max: 150, unidade: 'mpm' },
  { campo: 'tpcSegundos', rotulo: 'TPC', min: 0, max: 10, unidade: 's' },
  { campo: 'escoreCorporal', rotulo: 'Escore corporal', min: 1, max: 9, unidade: '' }
];

@Injectable({ providedIn: 'root' })
export class ProntuarioService {

  private readonly chave = 'petvitaliz.prontuarios';
  private readonly chaveProfissional = 'petvitaliz.profissional';

  // ---------- Profissional logado ----------

  /** Guarda nome e CRMV do funcionário logado (vem de /funcionario/perfil-dados). */
  definirProfissional(p: Profissional): void {
    try {
      localStorage.setItem(this.chaveProfissional, JSON.stringify({ nome: (p.nome || '').trim(), crmv: (p.crmv || '').trim() }));
    } catch { /* armazenamento bloqueado */ }
  }

  profissionalAtual(): Profissional {
    let p: Profissional = { nome: this.nomeUsuarioLogado(), crmv: '' };
    try {
      const salvo = JSON.parse(localStorage.getItem(this.chaveProfissional) || 'null');
      if (salvo?.nome) {
        p = { nome: salvo.nome, crmv: salvo.crmv || '' };
      }
    } catch { /* ignora */ }
    if (!p.crmv && !environment.production) {
      p = { ...p, crmv: CRMV_TESTE };
    }
    return p;
  }

  // ---------- Criar / ler ----------

  novo(dados: { idConsulta: number; idPet: number | null; pet: string; tutor: string; data: string; hora: string; modalidade?: Modalidade }): RegistroAtendimento {
    const agora = new Date().toISOString();
    return {
      versao: 2,
      idConsulta: dados.idConsulta,
      idPet: dados.idPet,
      pet: dados.pet,
      tutor: dados.tutor,
      status: 'rascunho',
      data: dados.data,
      hora: dados.hora,
      modalidade: dados.modalidade || 'clinica',
      local: 'Clínica PetVitaliz',
      responsavel: this.profissionalAtual(),
      subjetivo: { queixaPrincipal: '', historico: '', medicamentosEmUso: '' },
      objetivo: { sinais: this.sinaisVazios(), exameFisico: '', examesSolicitados: [], resultadosExames: '' },
      avaliacao: { diagnosticoPresuntivo: '', diagnosticoConclusivo: '', diferenciais: '' },
      plano: { procedimentos: [], prescricoes: [], imunizacoes: [], orientacoes: '', retornoEm: '' },
      anexos: [],
      ocorrencias: [],
      adendos: [],
      criadoEm: agora,
      atualizadoEm: agora
    };
  }

  /** Mantido por compatibilidade com quem chamava a versão da API. Os dados ficam no navegador por enquanto. */
  recarregar(): void {}

  obter(idConsulta: number | null | undefined): RegistroAtendimento | null {
    if (idConsulta == null) {
      return null;
    }
    return this.ler()[String(idConsulta)] || null;
  }

  /** Registros de um pet, do mais recente para o mais antigo. Vínculo só pelo id. */
  listarDoPet(idPet: number | null | undefined): RegistroAtendimento[] {
    if (idPet == null) {
      return [];
    }
    return Object.values(this.ler())
      .filter(p => p.idPet === idPet)
      .sort((a, b) => (b.data + b.hora).localeCompare(a.data + a.hora));
  }

  /** O que o tutor pode ver: registros finalizados e consultas com ocorrência (cancelada etc.). */
  listarDoPetParaTutor(idPet: number | null | undefined): RegistroAtendimento[] {
    return this.listarDoPet(idPet).filter(p => this.finalizado(p) || p.ocorrencias.length > 0);
  }

  // ---------- Editar (só rascunho) ----------

  /** Salva o rascunho. Registro finalizado não é alterado (devolve o que está gravado). */
  salvarRascunho(p: RegistroAtendimento): RegistroAtendimento {
    const todos = this.ler();
    const atual = todos[String(p.idConsulta)];
    if (atual && atual.status === 'finalizado') {
      return atual;
    }
    const salvo: RegistroAtendimento = {
      ...p,
      status: 'rascunho',
      // ocorrências e adendos nunca são reescritos pelo formulário
      ocorrencias: atual?.ocorrencias || p.ocorrencias || [],
      adendos: atual?.adendos || p.adendos || [],
      responsavel: p.responsavel?.crmv ? p.responsavel : this.profissionalAtual(),
      atualizadoEm: new Date().toISOString()
    };
    todos[String(p.idConsulta)] = salvo;
    this.gravar(todos);
    return salvo;
  }

  /** Ajusta dia/hora reais quando a consulta é antecipada (permitido mesmo sem conteúdo clínico). */
  marcarAntecipacao(base: RegistroAtendimento, data: string, hora: string): RegistroAtendimento {
    if (base.status === 'finalizado') {
      return base;
    }
    return this.salvarRascunho({ ...base, antecipadaDe: base.antecipadaDe || `${base.data} ${base.hora}`, data, hora });
  }

  // ---------- Validar / finalizar ----------

  validar(p: RegistroAtendimento): ResultadoValidacao {
    const s = p.objetivo.sinais;
    const temMedidas = !!this.numero(s.pesoKg) && !!this.numero(s.temperaturaC);
    const itens: ItemValidacao[] = [
      { rotulo: 'CRMV do veterinário', ok: !!p.responsavel?.crmv?.trim(), aba: 'geral' },
      { rotulo: 'S · Queixa principal', ok: p.subjetivo.queixaPrincipal.trim().length >= 10, aba: 'S' },
      { rotulo: 'O · Peso e temperatura', ok: temMedidas || s.motivoSemMedida.trim().length >= 5, aba: 'O' },
      { rotulo: 'A · Diagnóstico presuntivo', ok: !!p.avaliacao.diagnosticoPresuntivo.trim(), aba: 'A' },
      { rotulo: 'P · Procedimento ou orientação', ok: p.plano.procedimentos.length > 0 || !!p.plano.orientacoes.trim(), aba: 'P' }
    ];

    const avisos: string[] = [];
    for (const f of FAIXAS) {
      const bruto = s[f.campo];
      if (!bruto) continue;
      const n = this.numero(bruto);
      if (n === null || n < f.min || n > f.max) {
        avisos.push(`${f.rotulo} ${bruto}${f.unidade ? ' ' + f.unidade : ''} está fora da faixa esperada (${f.min} a ${f.max}). Confira.`);
      }
    }
    if (p.objetivo.examesSolicitados.length > 0 && p.anexos.length === 0) {
      avisos.push(`${p.objetivo.examesSolicitados.length} exame(s) sem laudo anexado. Não impede finalizar.`);
    }

    let erro = '';
    if (temPalavrao(this.textoClinico(p))) {
      erro = 'Há palavras impróprias no prontuário. Revise antes de finalizar.';
    } else if (!itens[0].ok) {
      erro = 'Seu CRMV não está no cadastro. Preencha em Meu perfil para poder assinar.';
    }
    return { ok: itens.every(i => i.ok) && !erro, itens, avisos, erro };
  }

  /** Valida, assina (data, hora, hash) e trava o registro. */
  async finalizar(p: RegistroAtendimento): Promise<{ ok: boolean; registro: RegistroAtendimento; validacao: ResultadoValidacao }> {
    const validacao = this.validar(p);
    if (!validacao.ok) {
      return { ok: false, registro: p, validacao };
    }
    const rascunho = this.salvarRascunho(p);
    if (rascunho.status === 'finalizado') {
      return { ok: true, registro: rascunho, validacao };
    }
    const finalizadoEm = new Date().toISOString();
    const base: RegistroAtendimento = { ...rascunho, status: 'finalizado', finalizadoEm };
    const hash = await this.calcularHash(this.conteudoAssinado(base));
    const final: RegistroAtendimento = { ...base, hashFinalizacao: hash, atualizadoEm: finalizadoEm };
    const todos = this.ler();
    todos[String(p.idConsulta)] = final;
    this.gravar(todos);
    return { ok: true, registro: final, validacao };
  }

  // ---------- Só acrescentar ----------

  adicionarAdendo(idConsulta: number, texto: string, motivo: string): { ok: boolean; erro: string; registro: RegistroAtendimento | null } {
    const todos = this.ler();
    const atual = todos[String(idConsulta)];
    if (!atual || atual.status !== 'finalizado') {
      return { ok: false, erro: 'Só dá para criar adendo em registro finalizado.', registro: atual || null };
    }
    const t = texto.trim();
    const m = motivo.trim();
    if (t.length < 5 || m.length < 5) {
      return { ok: false, erro: 'Escreva o adendo e o motivo (pelo menos 5 caracteres cada).', registro: atual };
    }
    if (temPalavrao(t) || temPalavrao(m)) {
      return { ok: false, erro: 'Há palavras impróprias no adendo. Revise antes de salvar.', registro: atual };
    }
    const novo: Adendo = { texto: t, motivo: m, em: new Date().toISOString(), por: this.profissionalAtual() };
    const salvo: RegistroAtendimento = { ...atual, adendos: [...atual.adendos, novo] };
    todos[String(idConsulta)] = salvo;
    this.gravar(todos);
    return { ok: true, erro: '', registro: salvo };
  }

  /** Registra uma ação (com motivo) no prontuário da consulta. */
  registrarOcorrencia(base: RegistroAtendimento, oc: Omit<OcorrenciaConsulta, 'em' | 'por'>): RegistroAtendimento {
    const todos = this.ler();
    const atual = todos[String(base.idConsulta)] || base;
    const nova: OcorrenciaConsulta = { ...oc, em: new Date().toISOString(), por: this.profissionalAtual().nome };
    const salvo: RegistroAtendimento = { ...atual, ocorrencias: [...(atual.ocorrencias || []), nova] };
    todos[String(base.idConsulta)] = salvo;
    this.gravar(todos);
    return salvo;
  }

  // ---------- Avisos para o tutor ----------

  /**
   * Avisos que saem do prontuário assinado: retorno marcado pelo veterinário,
   * próxima dose de vacina (até 30 dias) e prontuário novo (últimos 7 dias).
   * Quando o backend existir, isso vira notificação de verdade (e-mail/push).
   */
  avisosDoTutor(pets: { id_pet: number; nome: string }[], opcoes = { vacinas: true }): AvisoProntuario[] {
    const hoje = this.hojeISO();
    const em30 = this.somarDias(hoje, 30);
    const avisos: AvisoProntuario[] = [];
    for (const pet of pets) {
      for (const p of this.listarDoPet(pet.id_pet).filter(r => this.finalizado(r))) {
        const vet = p.responsavel?.nome ? ` · pedido por ${p.responsavel.nome}` : '';
        if (p.plano.retornoEm && p.plano.retornoEm >= hoje) {
          avisos.push({
            tipo: 'retorno', data: p.plano.retornoEm, idPet: pet.id_pet, icone: 'event_repeat', tom: 'amarelo',
            titulo: `Retorno de ${pet.nome}`,
            texto: `${this.diaPorExtenso(p.plano.retornoEm)}${vet}`,
            rota: '/user/agendamento'
          });
        }
        if (opcoes.vacinas) {
          for (const v of p.plano.imunizacoes) {
            if (v.proximaDose && v.proximaDose >= hoje && v.proximaDose <= em30) {
              avisos.push({
                tipo: 'vacina', data: v.proximaDose, idPet: pet.id_pet, icone: 'vaccines', tom: 'azul',
                titulo: `Vacina de ${pet.nome}: ${v.vacina || 'próxima dose'}`,
                texto: this.diaPorExtenso(v.proximaDose),
                rota: '/user/agendamento'
              });
            }
          }
        }
        const finalizadoDia = (p.finalizadoEm || '').slice(0, 10);
        if (finalizadoDia && finalizadoDia >= this.somarDias(hoje, -7)) {
          avisos.push({
            tipo: 'prontuario', data: finalizadoDia, idPet: pet.id_pet, icone: 'description', tom: 'verde',
            titulo: `Prontuário de ${pet.nome} disponível`,
            texto: `Consulta de ${this.dataBR(p.data)}${vet.replace('pedido', 'assinado')}`,
            rota: '/user/listar/pet'
          });
        }
      }
    }
    // Retornos e vacinas: o mais próximo primeiro; prontuários novos no fim
    const ordem = { retorno: 0, vacina: 1, prontuario: 2 };
    return avisos.sort((a, b) => ordem[a.tipo] - ordem[b.tipo] || a.data.localeCompare(b.data));
  }

  private hojeISO(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  private somarDias(iso: string, dias: number): string {
    const [a, m, d] = iso.split('-').map(Number);
    const x = new Date(a, m - 1, d + dias);
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  }

  private dataBR(iso: string): string {
    const [a, m, d] = String(iso || '').split('-');
    return d ? `${d}/${m}/${a}` : '';
  }

  /** "Hoje", "Amanhã" ou "Sexta, 13/12". */
  private diaPorExtenso(iso: string): string {
    const hoje = this.hojeISO();
    if (iso === hoje) return 'Hoje';
    if (iso === this.somarDias(hoje, 1)) return 'Amanhã';
    const [a, m, d] = iso.split('-').map(Number);
    const txt = new Date(a, m - 1, d).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' });
    return txt.charAt(0).toUpperCase() + txt.slice(1);
  }

  // ---------- Consultas rápidas para as telas ----------

  finalizado(p: RegistroAtendimento | null): boolean {
    return !!p && p.status === 'finalizado';
  }

  /** Tem anotação clínica ou alguma ação registrada? (para mostrar no histórico) */
  temRegistro(p: RegistroAtendimento | null): boolean {
    return this.temConteudo(p) || !!p?.ocorrencias?.length;
  }

  /** Tem pelo menos uma anotação clínica preenchida? */
  temConteudo(p: RegistroAtendimento | null): boolean {
    return !!p && !!this.textoClinico(p).trim();
  }

  /** Linha curta para listas: diagnóstico, senão procedimento, senão queixa. */
  titulo(p: RegistroAtendimento): string {
    const ultima = p.ocorrencias[p.ocorrencias.length - 1];
    if (ultima?.tipo === 'cancelada') return 'Consulta cancelada';
    if (ultima?.tipo === 'reagendada' && !this.temConteudo(p)) return 'Consulta reagendada';
    const texto = p.avaliacao.diagnosticoConclusivo || p.avaliacao.diagnosticoPresuntivo
      || p.plano.procedimentos[0]?.descricao || p.subjetivo.queixaPrincipal || 'Atendimento';
    return texto.split('\n')[0];
  }

  /** Texto usado na busca do histórico (datas por extenso + conteúdo). */
  textoBusca(p: RegistroAtendimento | null): string {
    return p ? this.normalizar(this.textoClinico(p)) : '';
  }

  normalizar(t: string): string {
    return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  }

  // ---------- armazenamento (trocar pela API depois) ----------

  private ler(): Record<string, RegistroAtendimento> {
    let bruto: Record<string, any> = {};
    try {
      bruto = JSON.parse(localStorage.getItem(this.chave) || '{}') || {};
    } catch {
      return {};
    }
    let migrou = false;
    const todos: Record<string, RegistroAtendimento> = {};
    for (const [id, r] of Object.entries(bruto)) {
      if (r && r.versao === 2) {
        todos[id] = r as RegistroAtendimento;
      } else if (r) {
        todos[id] = this.migrar(r);
        migrou = true;
      }
    }
    if (migrou) {
      this.gravar(todos);
    }
    return todos;
  }

  private gravar(todos: Record<string, RegistroAtendimento>): void {
    try {
      localStorage.setItem(this.chave, JSON.stringify(todos));
    } catch {
      // armazenamento cheio ou bloqueado: nada a fazer aqui
    }
  }

  /** Converte um registro do formato antigo (campos soltos) para o SOAP. */
  private migrar(v: any): RegistroAtendimento {
    const base = this.novo({
      idConsulta: Number(v.idConsulta), idPet: v.idPet ?? null, pet: v.pet || '', tutor: v.tutor || '',
      data: v.data || '', hora: v.hora || ''
    });
    const texto = (x: any) => String(x || '').trim();
    const quando = v.atualizadoEm || base.criadoEm;
    const responsavel: Profissional = { nome: texto(v.veterinario), crmv: '' };
    const orientacoes = [texto(v.prescricao), texto(v.observacoes)].filter(Boolean).join('\n\n');
    const registro: RegistroAtendimento = {
      ...base,
      responsavel,
      subjetivo: { ...base.subjetivo, queixaPrincipal: texto(v.queixa) },
      objetivo: { ...base.objetivo, sinais: { ...base.objetivo.sinais, pesoKg: texto(v.peso), temperaturaC: texto(v.temperatura) }, exameFisico: texto(v.exame) },
      avaliacao: { ...base.avaliacao, diagnosticoPresuntivo: texto(v.diagnostico) },
      plano: {
        ...base.plano,
        procedimentos: texto(v.procedimentos) ? [{ descricao: texto(v.procedimentos), realizadoEm: quando, profissional: responsavel }] : [],
        orientacoes
      },
      ocorrencias: Array.isArray(v.ocorrencias) ? v.ocorrencias : [],
      antecipadaDe: v.antecipadaDe,
      criadoEm: quando,
      atualizadoEm: quando,
      migrado: true
    };
    // Registro antigo com anotação foi "salvo e concluído": vira finalizado (sem hash, marcado como migrado)
    if (this.temConteudo(registro)) {
      registro.status = 'finalizado';
      registro.finalizadoEm = quando;
    }
    return registro;
  }

  // ---------- utilidades ----------

  private sinaisVazios(): SinaisVitais {
    return {
      pesoKg: '', temperaturaC: '', frequenciaCardiaca: '', frequenciaRespiratoria: '', tpcSegundos: '',
      mucosas: '', desidratacao: '', escoreCorporal: '', estadoGeral: '', motivoSemMedida: ''
    };
  }

  private textoClinico(p: RegistroAtendimento): string {
    return [
      p.subjetivo.queixaPrincipal, p.subjetivo.historico, p.subjetivo.medicamentosEmUso,
      p.objetivo.exameFisico, p.objetivo.resultadosExames, p.objetivo.examesSolicitados.join(' '),
      p.avaliacao.diagnosticoPresuntivo, p.avaliacao.diagnosticoConclusivo, p.avaliacao.diferenciais,
      p.plano.procedimentos.map(x => x.descricao).join(' '),
      p.plano.prescricoes.map(x => `${x.medicamento} ${x.dose} ${x.via} ${x.frequencia} ${x.duracao}`).join(' '),
      p.plano.imunizacoes.map(x => `${x.vacina} ${x.fabricante} ${x.lote}`).join(' '),
      p.plano.orientacoes
    ].filter(t => !!t && !!t.trim()).join('\n');
  }

  /** Tudo o que a assinatura protege (sem adendos/ocorrências, que vêm depois). */
  private conteudoAssinado(p: RegistroAtendimento): string {
    const { adendos, ocorrencias, anexos, hashFinalizacao, atualizadoEm, ...resto } = p;
    return JSON.stringify(resto);
  }

  private async calcularHash(texto: string): Promise<string> {
    try {
      const dados = new TextEncoder().encode(texto);
      const resumo = await crypto.subtle.digest('SHA-256', dados);
      return Array.from(new Uint8Array(resumo)).map(b => b.toString(16).padStart(2, '0')).join('');
    } catch {
      return ''; // navegador sem crypto.subtle (http fora de localhost)
    }
  }

  private numero(t: string): number | null {
    const n = Number(String(t || '').replace(',', '.'));
    return t && !isNaN(n) ? n : null;
  }

  private nomeUsuarioLogado(): string {
    try {
      const u = JSON.parse(localStorage.getItem('usuarioLogado') || 'null');
      return (u?.nome || '').trim();
    } catch {
      return '';
    }
  }
}
