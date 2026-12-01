import { Injectable } from '@angular/core';

/** Ação feita na consulta, com o motivo que o profissional escreveu. */
export interface OcorrenciaConsulta {
  tipo: 'antecipada' | 'reagendada' | 'cancelada';
  motivo: string;
  detalhe: string;   // ex.: "Era 05/12/2026 às 17:00 · iniciada às 10:15"
  em: string;        // ISO
  por: string;       // nome de quem fez
}

/** Anotações do veterinário sobre uma consulta. */
export interface Prontuario {
  idConsulta: number;
  idPet: number | null;
  pet: string;
  tutor: string;
  data: string;          // data da consulta (AAAA-MM-DD)
  hora: string;
  peso: string;          // kg
  temperatura: string;   // °C
  queixa: string;        // queixa principal / anamnese
  exame: string;         // exame físico
  diagnostico: string;
  procedimentos: string; // o que foi feito na consulta
  prescricao: string;    // medicamentos e orientações
  observacoes: string;   // retorno, recomendações
  veterinario: string;
  atualizadoEm: string;  // ISO
  /** Data e hora originais quando a consulta foi antecipada (AAAA-MM-DD HH:MM) */
  antecipadaDe?: string;
  /** Antecipações, reagendamentos e cancelamentos, com o motivo */
  ocorrencias?: OcorrenciaConsulta[];
}

/**
 * Prontuários das consultas.
 *
 * POR ENQUANTO fica salvo no navegador (localStorage), porque o backend ainda não tem
 * esse campo. Quando a API existir, troque só os métodos ler()/gravar() por chamadas a
 * GET/PUT /funcionario/consultas/{id}/prontuario: as telas não precisam mudar.
 */
@Injectable({ providedIn: 'root' })
export class ProntuarioService {

  private readonly chave = 'petvitaliz.prontuarios';

  novo(dados: Pick<Prontuario, 'idConsulta' | 'idPet' | 'pet' | 'tutor' | 'data' | 'hora'>): Prontuario {
    return {
      ...dados,
      peso: '', temperatura: '', queixa: '', exame: '', diagnostico: '',
      procedimentos: '', prescricao: '', observacoes: '',
      veterinario: this.nomeVeterinario(), atualizadoEm: ''
    };
  }

  obter(idConsulta: number | null | undefined): Prontuario | null {
    if (idConsulta == null) {
      return null;
    }
    return this.ler()[String(idConsulta)] || null;
  }

  salvar(p: Prontuario): Prontuario {
    const todos = this.ler();
    const salvo: Prontuario = { ...p, veterinario: p.veterinario || this.nomeVeterinario(), atualizadoEm: new Date().toISOString() };
    todos[String(p.idConsulta)] = salvo;
    this.gravar(todos);
    return salvo;
  }

  /** Prontuários de um pet, do mais recente para o mais antigo. */
  listarDoPet(nome: string, idPet?: number | null): Prontuario[] {
    const alvo = this.normalizar(nome);
    return Object.values(this.ler())
      .filter(p => (idPet != null && p.idPet === idPet) || (!!alvo && this.normalizar(p.pet) === alvo))
      .sort((a, b) => (b.data + b.hora).localeCompare(a.data + a.hora));
  }

  /** Registra uma ação (com motivo) no prontuário da consulta. */
  registrarOcorrencia(base: Prontuario, oc: Omit<OcorrenciaConsulta, 'em' | 'por'>): Prontuario {
    const nova: OcorrenciaConsulta = { ...oc, em: new Date().toISOString(), por: this.nomeVeterinario() };
    return this.salvar({ ...base, ocorrencias: [...(base.ocorrencias || []), nova] });
  }

  /** Tem anotação clínica ou alguma ação registrada? (para mostrar no histórico) */
  temRegistro(p: Prontuario | null): boolean {
    return this.temConteudo(p) || !!p?.ocorrencias?.length;
  }

  /** Tem pelo menos uma anotação clínica preenchida? */
  temConteudo(p: Prontuario | null): boolean {
    return !!p && [p.queixa, p.exame, p.diagnostico, p.procedimentos, p.prescricao, p.observacoes]
      .some(t => !!t && !!t.trim());
  }

  // ---------- armazenamento (trocar pela API depois) ----------

  private ler(): Record<string, Prontuario> {
    try {
      return JSON.parse(localStorage.getItem(this.chave) || '{}') || {};
    } catch {
      return {};
    }
  }

  private gravar(todos: Record<string, Prontuario>): void {
    try {
      localStorage.setItem(this.chave, JSON.stringify(todos));
    } catch {
      // armazenamento cheio ou bloqueado: nada a fazer aqui
    }
  }

  private nomeVeterinario(): string {
    try {
      const u = JSON.parse(localStorage.getItem('usuarioLogado') || 'null');
      return (u?.nome || '').trim();
    } catch {
      return '';
    }
  }

  private normalizar(t: string): string {
    return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  }
}
