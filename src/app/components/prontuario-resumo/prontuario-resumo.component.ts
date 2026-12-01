import { Component, Input } from '@angular/core';
import { Prontuario } from '../../core/services/prontuario.service';

/** Mostra o prontuário de uma consulta (somente leitura). Usado na ficha e no histórico. */
@Component({
  selector: 'app-prontuario-resumo',
  standalone: true,
  template: `
    <div class="pront">
      @for (o of prontuario.ocorrencias || []; track o.em) {
        <div class="ocorrencia" [attr.data-tipo]="o.tipo">
          <p class="oc-topo"><strong>{{ rotuloOcorrencia(o.tipo) }}</strong> · {{ dataHora(o.em) }}{{ o.por ? ' · ' + o.por : '' }}</p>
          @if (o.detalhe) { <p class="oc-detalhe">{{ o.detalhe }}</p> }
          <p class="oc-motivo">“{{ o.motivo }}”</p>
        </div>
      }
      @if (prontuario.antecipadaDe && !temOcorrencia('antecipada')) {
        <p class="antecipada">Atendimento antecipado · estava marcado para {{ dataOriginal() }}</p>
      }
      @if (prontuario.peso || prontuario.temperatura) {
        <p class="sinais">
          @if (prontuario.peso) { <span>Peso: <strong>{{ prontuario.peso }} kg</strong></span> }
          @if (prontuario.temperatura) { <span>Temperatura: <strong>{{ prontuario.temperatura }} °C</strong></span> }
        </p>
      }
      @for (item of itens; track item.rotulo) {
        @if (item.texto) {
          <div class="item">
            <small>{{ item.rotulo }}</small>
            <p>{{ item.texto }}</p>
          </div>
        }
      }
      @if (prontuario.veterinario || prontuario.atualizadoEm) {
        <p class="assinatura">
          {{ prontuario.veterinario ? 'Registrado por ' + prontuario.veterinario : 'Registrado' }}
          @if (prontuario.atualizadoEm) { em {{ dataHora(prontuario.atualizadoEm) }} }
        </p>
      }
    </div>
  `,
  styles: [`
    .pront { display: grid; gap: 8px; font-size: 13px; }
    .ocorrencia { padding: 8px 12px; border-left: 3px solid #5d6ed3; border-radius: 8px; background: #eef1ff; }
    .ocorrencia[data-tipo='reagendada'] { border-left-color: #6b46c1; background: #f4effd; }
    .ocorrencia[data-tipo='cancelada'] { border-left-color: #d64545; background: #fdeeee; }
    .ocorrencia p { margin: 0; }
    .oc-topo { color: var(--ink-soft, #626b85); font-size: 12px; }
    .oc-topo strong { color: var(--ink, #141a33); }
    .oc-detalhe { color: var(--ink-soft, #626b85); font-size: 12px; }
    .oc-motivo { margin-top: 2px !important; color: var(--ink, #141a33); font-style: italic; white-space: pre-line; }
    .antecipada { margin: 0; padding: 6px 10px; border-radius: 8px; background: var(--info-bg, #eef1ff); color: var(--navy-800, #283593); font-size: 12px; font-weight: 600; }
    .sinais { display: flex; flex-wrap: wrap; gap: 6px 16px; margin: 0; color: var(--ink-soft, #626b85); }
    .sinais strong { color: var(--ink, #141a33); }
    .item small { display: block; margin-bottom: 2px; color: var(--ink-mute, #98a0b6); font-size: 11px; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; }
    .item p { margin: 0; color: var(--ink, #141a33); white-space: pre-line; line-height: 1.5; }
    .assinatura { margin: 2px 0 0; color: var(--ink-mute, #98a0b6); font-size: 12px; }
  `]
})
export class ProntuarioResumoComponent {
  @Input({ required: true }) prontuario!: Prontuario;
  /** Na área do cliente: esconde o exame físico detalhado (anotação técnica da equipe) */
  @Input() paraTutor = false;

  get itens(): { rotulo: string; texto: string }[] {
    const p = this.prontuario;
    return [
      { rotulo: 'Queixa principal', texto: p.queixa },
      { rotulo: 'Exame físico', texto: this.paraTutor ? '' : p.exame },
      { rotulo: 'Diagnóstico', texto: p.diagnostico },
      { rotulo: 'Procedimentos realizados', texto: p.procedimentos },
      { rotulo: 'Prescrição e orientações', texto: p.prescricao },
      { rotulo: 'Observações / retorno', texto: p.observacoes }
    ].map(i => ({ ...i, texto: (i.texto || '').trim() }));
  }

  rotuloOcorrencia(tipo: string): string {
    return tipo === 'antecipada' ? 'Antecipada' : tipo === 'reagendada' ? 'Reagendada' : 'Cancelada';
  }

  temOcorrencia(tipo: string): boolean {
    return (this.prontuario.ocorrencias || []).some(o => o.tipo === tipo);
  }

  dataOriginal(): string {
    const [data, hora] = String(this.prontuario.antecipadaDe || '').split(' ');
    const [ano, mes, dia] = (data || '').split('-');
    return dia ? `${dia}/${mes}/${ano}${hora ? ' às ' + hora : ''}` : '';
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
