import { TPipe } from '../../core/i18n/t.pipe';
import { Component, Input } from '@angular/core';
import { Prontuario } from '../../core/services/prontuario.service';

interface Linha { rotulo: string; texto: string; }
interface Secao { letra: string; titulo: string; linhas: Linha[]; }

/**
 * Cartão do prontuário de uma consulta (somente leitura).
 * Mostra um resumo e, no botão "Ver anotações completas", todas as seções S/O/A/P.
 * Usado na ficha, no histórico do funcionário e na área do tutor.
 */
@Component({
  selector: 'app-prontuario-resumo',
  standalone: true,
  imports: [TPipe],
  template: `
    <article class="card">
      @for (o of prontuario.ocorrencias || []; track o.em) {
        <div class="ocorrencia" [attr.data-tipo]="o.tipo">
          <span class="oc-tag">{{ (rotuloOcorrencia(o.tipo)) | t }}</span>
          <div>
            <p class="oc-motivo">{{ (o.motivo) | t }}</p>
            <p class="oc-meta">{{ (o.detalhe ? o.detalhe + ' · ' : '') | t }}{{ (dataHora(o.em)) | t }}{{ (o.por ? ' · ' + o.por : '') | t }}</p>
          </div>
        </div>
      }

      @if (mostrarClinico && temClinico) {
        <header class="topo">
          <div class="topo-texto">
            <span class="rotulo-mini">{{ (paraTutor ? 'Diagnóstico' : 'Avaliação') | t }}</span>
            <h4>{{ (titulo) | t }}</h4>
            <p class="meta">
              {{ (dataBR(prontuario.data)) | t }}{{ (prontuario.hora ? ' às ' + prontuario.hora : '') | t }}
              @if (prontuario.responsavel.nome) { · {{ (prontuario.responsavel.nome) | t }} }
              @if (prontuario.responsavel.crmv && !paraTutor) { {{ '· CRMV' | t }} {{ (prontuario.responsavel.crmv) | t }} }
            </p>
          </div>
          @if (prontuario.status === 'finalizado') {
            <span class="selo ok">{{ '✓ Assinado' | t }}</span>
          } @else if (!paraTutor) {
            <span class="selo rascunho">{{ 'Rascunho' | t }}</span>
          }
        </header>

        @if (chipsSinais.length) {
          <ul class="chips">
            @for (c of chipsSinais; track c.rotulo) {
              <li><small>{{ (c.rotulo) | t }}</small><strong>{{ (c.valor) | t }}</strong></li>
            }
          </ul>
        }

        @if (!aberto) {
          <dl class="resumo">
            @for (l of linhasResumo; track l.rotulo) {
              <div><dt>{{ (l.rotulo) | t }}</dt><dd>{{ (l.texto) | t }}</dd></div>
            }
          </dl>
        }

        @if (aberto) {
          <div class="completo">
            @for (s of secoes; track s.letra) {
              @if (s.linhas.length) {
                <section class="secao">
                  <h5><span class="letra">{{ (s.letra) | t }}</span>{{ (s.titulo) | t }}</h5>
                  <dl>
                    @for (l of s.linhas; track l.rotulo) {
                      <div><dt>{{ (l.rotulo) | t }}</dt><dd>{{ (l.texto) | t }}</dd></div>
                    }
                  </dl>
                </section>
              }
            }

            @if (prontuario.plano.prescricoes.length) {
              <section class="secao">
                <h5><span class="letra">℞</span>{{ (paraTutor ? 'Remédios' : 'Prescrição') | t }}</h5>
                <table class="presc">
                  <thead><tr><th>{{ 'Medicamento' | t }}</th><th>{{ 'Dose' | t }}</th><th>{{ 'Via' | t }}</th><th>{{ 'Frequência' | t }}</th><th>{{ 'Duração' | t }}</th></tr></thead>
                  <tbody>
                    @for (rx of prontuario.plano.prescricoes; track $index) {
                      <tr><td>{{ (rx.medicamento || '—') | t }}</td><td>{{ (rx.dose || '—') | t }}</td><td>{{ (rx.via || '—') | t }}</td><td>{{ (rx.frequencia || '—') | t }}</td><td>{{ (rx.duracao || '—') | t }}</td></tr>
                    }
                  </tbody>
                </table>
              </section>
            }

            @for (ad of prontuario.adendos || []; track ad.em) {
              <div class="adendo">
                <span class="oc-tag">{{ 'Adendo' | t }}</span>
                <div>
                  <p>{{ (ad.texto) | t }}</p>
                  <p class="oc-meta">{{ 'Motivo:' | t }} {{ (ad.motivo) | t }} · {{ (dataHora(ad.em)) | t }} · {{ (ad.por.nome) | t }}{{ (ad.por.crmv ? ', CRMV ' + ad.por.crmv : '') | t }}</p>
                </div>
              </div>
            }

            @if (prontuario.status === 'finalizado') {
              <p class="assinatura">
                {{ 'Assinado por' | t }} <strong>{{ (prontuario.responsavel.nome || 'veterinário(a)') | t }}</strong>{{ (prontuario.responsavel.crmv ? ' · CRMV ' + prontuario.responsavel.crmv : '') | t }}
                @if (prontuario.finalizadoEm) { em {{ (dataHora(prontuario.finalizadoEm)) | t }} }
                @if (prontuario.hashFinalizacao && !paraTutor) { <span class="hash">{{ 'Código de integridade:' | t }} {{ (prontuario.hashFinalizacao) | t }}</span> }
              </p>
            }
          </div>
        } @else if ((prontuario.adendos || []).length) {
          <p class="nota-adendo">{{ (prontuario.adendos.length) | t }} adendo{{ (prontuario.adendos.length > 1 ? 's' : '') | t }} {{ 'depois da assinatura' | t }}</p>
        }

        <button type="button" class="ver-mais" [attr.aria-expanded]="aberto" (click)="aberto = !aberto">
          {{ (aberto ? 'Mostrar resumo' : 'Ver anotações completas') | t }}
          <svg viewBox="0 0 24 24" aria-hidden="true" [class.virado]="aberto"><path d="m6 9 6 6 6-6"/></svg>
        </button>
      }
    </article>
  `,
  styles: [`
    :host { display: block; }
    .card { display: grid; gap: 14px; padding: 18px; border-radius: 16px; background: linear-gradient(180deg, #ffffff 0%, #fbfcff 100%); box-shadow: 0 1px 2px rgba(20, 26, 74, .04), 0 6px 20px rgba(20, 26, 74, .06); font-size: 13px; color: var(--ink, #141a33); }

    .ocorrencia, .adendo { display: flex; gap: 10px; align-items: center; padding: 8px 12px; border-radius: 999px; background: #f1f3ff; }
    .adendo { align-items: flex-start; border-radius: 12px; background: #f6f2fe; }
    .ocorrencia[data-tipo='reagendada'] { background: #f6f2fe; }
    .ocorrencia[data-tipo='cancelada'] { background: #fdf0f0; }
    .oc-tag { flex-shrink: 0; padding: 3px 10px; border-radius: 999px; background: #4055c8; color: #fff; font-size: 11px; font-weight: 700; letter-spacing: .02em; }
    .ocorrencia[data-tipo='cancelada'] .oc-tag { background: #d64545; }
    .adendo .oc-tag, .ocorrencia[data-tipo='reagendada'] .oc-tag { background: #6b46c1; }
    .ocorrencia > div { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 10px; min-width: 0; }
    .ocorrencia p, .adendo p { margin: 0; line-height: 1.45; white-space: pre-line; }
    .oc-motivo { font-weight: 600; }
    .oc-meta { color: var(--ink-soft, #626b85); font-size: 12px; }

    .topo { display: flex; justify-content: space-between; gap: 12px; align-items: flex-start; }
    .topo-texto { min-width: 0; }
    .rotulo-mini { color: #4055c8; font-size: 11px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
    .topo h4 { margin: 2px 0 4px; color: var(--navy-950, #10164a); font-size: 18px; font-weight: 700; line-height: 1.25; overflow-wrap: anywhere; }
    .meta { margin: 0; color: var(--ink-soft, #626b85); font-size: 12px; }
    .selo { flex-shrink: 0; padding: 5px 12px; border-radius: 999px; font-size: 12px; font-weight: 700; }
    .selo.ok { background: #e4f6ee; color: #16784f; }
    .selo.rascunho { background: #fdf3dc; color: #8a5a06; }

    .chips { display: grid; grid-template-columns: repeat(auto-fill, minmax(110px, 1fr)); gap: 8px; margin: 0; padding: 0; list-style: none; }
    .chips li { display: grid; gap: 2px; padding: 10px 12px; border-radius: 12px; background: #f3f5fb; }
    .chips small { color: var(--ink-mute, #6b7389); font-size: 10px; font-weight: 700; letter-spacing: .05em; text-transform: uppercase; }
    .chips strong { color: var(--navy-950, #10164a); font-size: 15px; }

    dl { display: grid; gap: 0; margin: 0; }
    dl div { display: grid; grid-template-columns: 140px minmax(0, 1fr); gap: 12px; padding: 9px 0; border-bottom: 1px solid #eef1f8; }
    dl div:last-child { border-bottom: 0; }
    dt { color: var(--ink-mute, #6b7389); font-size: 12px; font-weight: 600; }
    dd { margin: 0; color: var(--ink, #141a33); font-weight: 500; line-height: 1.5; white-space: pre-line; overflow-wrap: anywhere; }
    @media (max-width: 560px) { dl div { grid-template-columns: 1fr; gap: 2px; } }

    .completo { display: grid; gap: 10px; }
    .secao { padding: 12px 16px 6px; border-radius: 14px; background: #f7f8fc; }
    .secao h5 { display: flex; align-items: center; gap: 8px; margin: 0 0 4px; color: var(--navy-800, #283593); font-size: 13px; }
    .letra { display: inline-grid; place-items: center; width: 24px; height: 24px; border-radius: 8px; background: #4055c8; color: #fff; font-size: 12px; font-weight: 700; }
    .secao dl div { border-bottom-color: #e8ebf4; }
    .presc { width: 100%; margin-bottom: 8px; border-collapse: separate; border-spacing: 0; font-size: 12px; }
    .presc th { padding: 6px 8px; color: var(--ink-mute, #6b7389); font-size: 11px; font-weight: 700; text-align: left; text-transform: uppercase; letter-spacing: .04em; }
    .presc td { padding: 8px; background: #fff; border-top: 1px solid #e8ebf4; }
    .assinatura { display: grid; gap: 2px; margin: 0; padding: 10px 14px; border-radius: 12px; background: #eefaf3; color: #2f5a45; font-size: 12px; }
    .hash { font-family: ui-monospace, monospace; font-size: 11px; color: #5d7a6b; word-break: break-all; }
    .nota-adendo { margin: 0; color: #5b3fa0; font-size: 12px; font-weight: 600; }

    .ver-mais { display: inline-flex; align-items: center; justify-self: start; gap: 6px; height: 36px; padding: 0 14px; border: 0; border-radius: 999px; background: #eef1ff; color: #283593; font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; transition: background .15s; }
    .ver-mais:hover { background: #dfe4ff; }
    .ver-mais svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 2; transition: transform .15s; }
    .ver-mais svg.virado { transform: rotate(180deg); }
  `]
})
export class ProntuarioResumoComponent {
  @Input({ required: true }) prontuario!: Prontuario;
  /** Na área do cliente: linguagem simples, sem exame físico e sem rascunhos */
  @Input() paraTutor = false;
  /** Começa aberto (todas as anotações) */
  @Input() aberto = false;

  /** O tutor só vê conteúdo clínico depois de assinado. */
  get mostrarClinico(): boolean {
    return !this.paraTutor || this.prontuario.status === 'finalizado';
  }

  get temClinico(): boolean {
    return this.secoes.some(s => s.linhas.length > 0) || this.prontuario.plano.prescricoes.length > 0 || this.chipsSinais.length > 0;
  }

  get titulo(): string {
    const p = this.prontuario;
    return (p.avaliacao.diagnosticoConclusivo || p.avaliacao.diagnosticoPresuntivo
      || p.plano.procedimentos[0]?.descricao || p.subjetivo.queixaPrincipal || 'Atendimento').split('\n')[0];
  }

  get chipsSinais(): { rotulo: string; valor: string }[] {
    const s = this.prontuario.objetivo?.sinais;
    if (!s) return [];
    const lista = [
      { rotulo: 'Peso', valor: s.pesoKg ? `${s.pesoKg} kg` : '' },
      { rotulo: 'Temperatura', valor: s.temperaturaC ? `${s.temperaturaC} °C` : '' }
    ];
    if (!this.paraTutor) {
      lista.push(
        { rotulo: 'FC', valor: s.frequenciaCardiaca ? `${s.frequenciaCardiaca} bpm` : '' },
        { rotulo: 'FR', valor: s.frequenciaRespiratoria ? `${s.frequenciaRespiratoria} mpm` : '' },
        { rotulo: 'TPC', valor: s.tpcSegundos ? `${s.tpcSegundos} s` : '' },
        { rotulo: 'Mucosas', valor: s.mucosas },
        { rotulo: 'Desidratação', valor: s.desidratacao },
        { rotulo: 'Escore', valor: s.escoreCorporal ? `${s.escoreCorporal}/9` : '' }
      );
    }
    return lista.filter(c => !!c.valor);
  }

  /** O que aparece fechado: motivo, conduta e retorno. */
  get linhasResumo(): Linha[] {
    const p = this.prontuario;
    const t = this.paraTutor;
    const remedios = p.plano.prescricoes.map(x => [x.medicamento, x.dose, x.frequencia].filter(Boolean).join(' ')).filter(Boolean).join('; ');
    return this.limpar([
      { rotulo: t ? 'Motivo da consulta' : 'Queixa', texto: p.subjetivo.queixaPrincipal },
      { rotulo: t ? 'Remédios' : 'Prescrição', texto: remedios },
      { rotulo: t ? 'Cuidados em casa' : 'Orientações', texto: p.plano.orientacoes },
      { rotulo: 'Retorno', texto: p.plano.retornoEm ? this.dataBR(p.plano.retornoEm) : '' }
    ]);
  }

  /** Tudo, separado em S/O/A/P. */
  get secoes(): Secao[] {
    const p = this.prontuario;
    const t = this.paraTutor;
    const s = p.objetivo.sinais;
    return [
      { letra: 'S', titulo: t ? 'O que você contou' : 'Subjetivo', linhas: this.limpar([
        { rotulo: t ? 'Motivo da consulta' : 'Queixa principal', texto: p.subjetivo.queixaPrincipal },
        { rotulo: 'Histórico', texto: p.subjetivo.historico },
        { rotulo: 'Medicamentos em uso', texto: p.subjetivo.medicamentosEmUso }
      ]) },
      { letra: 'O', titulo: t ? 'Exame' : 'Objetivo', linhas: this.limpar([
        { rotulo: 'Estado geral', texto: s.estadoGeral },
        { rotulo: 'Exame físico', texto: t ? '' : p.objetivo.exameFisico },
        { rotulo: 'Sem medida de peso/temp.', texto: t ? '' : s.motivoSemMedida },
        { rotulo: 'Exames solicitados', texto: p.objetivo.examesSolicitados.join(', ') },
        { rotulo: 'Resultados', texto: p.objetivo.resultadosExames }
      ]) },
      { letra: 'A', titulo: t ? 'Diagnóstico' : 'Avaliação', linhas: this.limpar([
        { rotulo: 'Diagnóstico presuntivo', texto: p.avaliacao.diagnosticoPresuntivo },
        { rotulo: 'Diagnóstico conclusivo', texto: p.avaliacao.diagnosticoConclusivo },
        { rotulo: 'Diferenciais', texto: t ? '' : p.avaliacao.diferenciais }
      ]) },
      { letra: 'P', titulo: t ? 'Tratamento' : 'Plano', linhas: this.limpar([
        { rotulo: t ? 'O que foi feito' : 'Procedimentos', texto: p.plano.procedimentos.map(x => this.procedimento(x)).join('\n') },
        { rotulo: 'Vacinas', texto: p.plano.imunizacoes.map(v => [v.vacina, v.fabricante, v.lote ? 'lote ' + v.lote : '', v.proximaDose ? 'próxima dose ' + this.dataBR(v.proximaDose) : ''].filter(Boolean).join(' · ')).join('\n') },
        { rotulo: t ? 'Cuidados em casa' : 'Orientações', texto: p.plano.orientacoes },
        { rotulo: 'Retorno', texto: p.plano.retornoEm ? this.dataBR(p.plano.retornoEm) : '' }
      ]) }
    ];
  }

  private limpar(linhas: Linha[]): Linha[] {
    return linhas.map(l => ({ ...l, texto: (l.texto || '').trim() })).filter(l => !!l.texto);
  }

  private procedimento(x: { descricao: string; realizadoEm: string; profissional: { nome: string; crmv: string } }): string {
    if (this.paraTutor) return x.descricao;
    const quem = [x.profissional?.nome, x.profissional?.crmv ? 'CRMV ' + x.profissional.crmv : ''].filter(Boolean).join(', ');
    return `${x.descricao} (${this.dataHora(x.realizadoEm)}${quem ? ' · ' + quem : ''})`;
  }

  rotuloOcorrencia(tipo: string): string {
    return tipo === 'antecipada' ? 'Antecipada' : tipo === 'reagendada' ? 'Reagendada' : 'Cancelada';
  }

  dataBR(iso: string): string {
    const [ano, mes, dia] = String(iso || '').split('T')[0].split('-');
    return dia ? `${dia}/${mes}/${ano}` : '';
  }

  dataHora(iso: string): string {
    const d = new Date(iso);
    if (isNaN(d.getTime())) {
      return '';
    }
    const dois = (n: number) => String(n).padStart(2, '0');
    return `${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${d.getFullYear()} às ${dois(d.getHours())}:${dois(d.getMinutes())}`;
  }
}
