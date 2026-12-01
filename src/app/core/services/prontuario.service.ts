import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';

type Area = 'funcionario' | 'user';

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
 * Prontuários das consultas, salvos na API.
 *
 * - Funcionário: GET /funcionario/prontuarios (todos), PUT /funcionario/consultas/{id}/prontuario
 *   e POST /funcionario/consultas/{id}/prontuario/ocorrencias.
 * - Tutor: GET /user/prontuarios (só os dos seus pets, sem o exame físico).
 *
 * As telas continuam lendo de forma síncrona (obter, listarDoPet): o serviço guarda uma cópia
 * em memória, carrega da API na primeira leitura e atualiza a cópia quando a API responde.
 */
@Injectable({ providedIn: 'root' })
export class ProntuarioService {

  private readonly chaveLocal = 'petvitaliz.prontuarios';
  private cache: Record<string, Prontuario> = {};
  private areaCarregada: Area | null = null;
  private carregando = false;
  private fila: Record<string, Promise<unknown>> = {};

  constructor(private http: HttpClient) {}

  novo(dados: Pick<Prontuario, 'idConsulta' | 'idPet' | 'pet' | 'tutor' | 'data' | 'hora'>): Prontuario {
    return {
      ...dados,
      peso: '', temperatura: '', queixa: '', exame: '', diagnostico: '',
      procedimentos: '', prescricao: '', observacoes: '',
      veterinario: this.nomeUsuario(), atualizadoEm: ''
    };
  }

  /** Busca de novo na API (ex.: depois de reagendar ou cancelar). */
  recarregar(): void {
    this.areaCarregada = null;
    this.garantirCarregado();
  }

  obter(idConsulta: number | null | undefined): Prontuario | null {
    this.garantirCarregado();
    if (idConsulta == null) {
      return null;
    }
    return this.cache[String(idConsulta)] || null;
  }

  salvar(p: Prontuario): Prontuario {
    const local: Prontuario = { ...p, veterinario: p.veterinario || this.nomeUsuario(), atualizadoEm: new Date().toISOString() };
    this.cache[String(p.idConsulta)] = local;
    const corpo = {
      peso: p.peso, temperatura: p.temperatura, queixa: p.queixa, exame: p.exame,
      diagnostico: p.diagnostico, procedimentos: p.procedimentos, prescricao: p.prescricao, observacoes: p.observacoes
    };
    this.enfileirar(p.idConsulta, () =>
      this.http.put<any>(`${environment.apiUrl}/funcionario/consultas/${p.idConsulta}/prontuario`, corpo, { withCredentials: true }));
    return local;
  }

  /** Prontuários de um pet, do mais recente para o mais antigo. */
  listarDoPet(nome: string, idPet?: number | null): Prontuario[] {
    this.garantirCarregado();
    const alvo = this.normalizar(nome);
    return Object.values(this.cache)
      .filter(p => (idPet != null && p.idPet === idPet) || (idPet == null && !!alvo && this.normalizar(p.pet) === alvo))
      .sort((a, b) => (b.data + b.hora).localeCompare(a.data + a.hora));
  }

  /** Registra uma ação (com motivo) no prontuário da consulta. */
  registrarOcorrencia(base: Prontuario, oc: Omit<OcorrenciaConsulta, 'em' | 'por'>): Prontuario {
    const nova: OcorrenciaConsulta = { ...oc, em: new Date().toISOString(), por: this.nomeUsuario() };
    const local: Prontuario = { ...base, ocorrencias: [...(base.ocorrencias || []), nova], atualizadoEm: nova.em };
    this.cache[String(base.idConsulta)] = local;
    this.enfileirar(base.idConsulta, () =>
      this.http.post<any>(`${environment.apiUrl}/funcionario/consultas/${base.idConsulta}/prontuario/ocorrencias`,
        { tipo: oc.tipo, motivo: oc.motivo, detalhe: oc.detalhe }, { withCredentials: true }));
    return local;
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

  // ---------- API ----------

  private area(): Area | null {
    const caminho = typeof window !== 'undefined' ? window.location.pathname : '';
    if (caminho.startsWith('/funcionario')) return 'funcionario';
    if (caminho.startsWith('/user')) return 'user';
    return null;
  }

  private garantirCarregado(): void {
    const area = this.area();
    if (!area || this.carregando || this.areaCarregada === area) {
      return;
    }
    this.carregando = true;
    this.http.get<any>(`${environment.apiUrl}/${area}/prontuarios`, { withCredentials: true }).subscribe({
      next: (res) => {
        const todos: Record<string, Prontuario> = {};
        for (const item of res?.prontuarios || []) {
          const p = this.daApi(item);
          todos[String(p.idConsulta)] = p;
        }
        this.cache = todos;
        this.areaCarregada = area;
        this.carregando = false;
      },
      error: () => {
        // API fora do ar ou ainda sem a rota: mostra o que ficou salvo neste navegador
        this.cache = { ...this.lerLocal(), ...this.cache };
        this.areaCarregada = area;
        this.carregando = false;
      }
    });
  }

  /** Um envio por consulta de cada vez, para a ocorrência não atropelar o salvamento. */
  private enfileirar(idConsulta: number, enviar: () => Observable<any>): void {
    const chave = String(idConsulta);
    const anterior = this.fila[chave] || Promise.resolve();
    this.fila[chave] = anterior
      .catch(() => undefined)
      .then(() => firstValueFrom(enviar()))
      .then((res: any) => {
        if (res?.prontuario) {
          this.cache[chave] = this.daApi(res.prontuario);
        }
      });
  }

  private daApi(o: any): Prontuario {
    const texto = (v: unknown) => (v == null ? '' : String(v));
    return {
      idConsulta: Number(o?.id_consulta),
      idPet: o?.id_pet ?? null,
      pet: texto(o?.pet),
      tutor: texto(o?.tutor),
      data: texto(o?.data).slice(0, 10),
      hora: texto(o?.hora).slice(0, 5),
      peso: texto(o?.peso),
      temperatura: texto(o?.temperatura),
      queixa: texto(o?.queixa),
      exame: texto(o?.exame),
      diagnostico: texto(o?.diagnostico),
      procedimentos: texto(o?.procedimentos),
      prescricao: texto(o?.prescricao),
      observacoes: texto(o?.observacoes),
      veterinario: texto(o?.veterinario),
      atualizadoEm: texto(o?.atualizado_em),
      antecipadaDe: o?.antecipada_de || undefined,
      ocorrencias: (o?.ocorrencias || []).map((x: any) => ({
        tipo: x?.tipo, motivo: texto(x?.motivo), detalhe: texto(x?.detalhe), em: texto(x?.em), por: texto(x?.por)
      }))
    };
  }

  private lerLocal(): Record<string, Prontuario> {
    try {
      return JSON.parse(localStorage.getItem(this.chaveLocal) || '{}') || {};
    } catch {
      return {};
    }
  }

  private nomeUsuario(): string {
    try {
      const u = JSON.parse(localStorage.getItem('usuarioLogado') || 'null');
      return (u?.nome || '').trim();
    } catch {
      return '';
    }
  }

  private normalizar(t: string): string {
    return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }
}
