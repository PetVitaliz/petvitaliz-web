import { TPipe } from '../../core/i18n/t.pipe';
import { Component, Input } from '@angular/core';
import { MODALIDADES, Prontuario } from '../../core/services/prontuario.service';

export interface PacienteDocumento {
  nome: string;
  especie?: string;
  raca?: string;
  sexo?: string;
  idade?: string;
  tutor?: string;
  tutorContato?: string;
}

interface Linha { rotulo: string; texto: string; }

/**
 * Prontuário de UM atendimento em formato de documento (como o PDF impresso):
 * cabeçalho da clínica, paciente, tutor, veterinário, S/O/A/P, receituário e assinatura.
 */
@Component({
  selector: 'app-prontuario-documento',
  standalone: true,
  imports: [TPipe],
  template: `
    <article class="folha">
      <header class="cabecalho">
        <img src="assets/img/logo.png" alt="PetVitaliz" class="logo" />
        <div class="titulo-doc">
          <h3>{{ 'Prontuário médico-veterinário' | t }}</h3>
          <p>{{ 'Atendimento nº' | t }} {{ (prontuario.idConsulta) | t }} · {{ (dataBR(prontuario.data)) | t }}{{ (prontuario.hora ? ' às ' + prontuario.hora : '') | t }}</p>
        </div>
      </header>

      <section class="identificacao">
        <div>
          <small>{{ 'Paciente' | t }}</small>
          <strong>{{ (paciente.nome) | t }}</strong>
          <span>{{ (juntar([paciente.especie, paciente.raca, paciente.sexo, paciente.idade])) | t }}</span>
        </div>
        <div>
          <small>{{ 'Tutor(a)' | t }}</small>
          <strong>{{ (paciente.tutor || prontuario.tutor || '—') | t }}</strong>
          @if (paciente.tutorContato) { <span>{{ (paciente.tutorContato) | t }}</span> }
        </div>
        <div>
          <small>{{ 'Médico(a)-veterinário(a)' | t }}</small>
          <strong>{{ (prontuario.responsavel.nome || '—') | t }}</strong>
          <span>{{ (prontuario.responsavel.crmv ? 'CRMV ' + prontuario.responsavel.crmv : 'CRMV não informado') | t }}</span>
        </div>
        <div>
          <small>{{ 'Atendimento' | t }}</small>
          <strong>{{ (modalidade) | t }}</strong>
          <span>{{ (prontuario.local) | t }}</span>
        </div>
      </section>

      @for (o of prontuario.ocorrencias || []; track o.em) {
        <p class="ocorrencia">
          <b>{{ (rotuloOcorrencia(o.tipo)) | t }}</b> — {{ (o.motivo) | t }}
          <span>{{ (o.detalhe) | t }}{{ (o.por ? ' · registrado por ' + o.por : '') | t }}</span>
        </p>
      }

      @if (sinais.length) {
        <table class="sinais">
          <tr>@for (s of sinais; track s.rotulo) { <th>{{ (s.rotulo) | t }}</th> }</tr>
          <tr>@for (s of sinais; track s.rotulo) { <td>{{ (s.texto) | t }}</td> }</tr>
        </table>
      }

      @for (sec of secoes; track sec.letra) {
        @if (sec.linhas.length) {
          <section class="secao">
            <h4><span>{{ (sec.letra) | t }}</span>{{ (sec.titulo) | t }}</h4>
            @for (l of sec.linhas; track l.rotulo) {
              <div class="campo">
                <small>{{ (l.rotulo) | t }}</small>
                <p>{{ (l.texto) | t }}</p>
              </div>
            }
          </section>
        }
      }

      @if (prontuario.plano.prescricoes.length) {
        <section class="secao">
          <h4><span>℞</span>{{ 'Receituário' | t }}</h4>
          <ol class="receita">
            @for (rx of prontuario.plano.prescricoes; track $index) {
              <li>
                <strong>{{ (rx.medicamento || 'Medicamento') | t }}</strong>{{ (rx.dose ? ' — ' + rx.dose : '') | t }}
                <span>{{ (juntar([rx.via ? 'via ' + rx.via : '', rx.frequencia, rx.duracao ? 'por ' + rx.duracao : ''])) | t }}</span>
              </li>
            }
          </ol>
        </section>
      }

      @if ((prontuario.adendos || []).length) {
        <section class="secao">
          <h4><span>+</span>{{ 'Adendos' | t }}</h4>
          @for (ad of prontuario.adendos; track ad.em) {
            <div class="adendo">
              <p>{{ (ad.texto) | t }}</p>
              <small>{{ 'Motivo:' | t }} {{ (ad.motivo) | t }} · {{ (dataHora(ad.em)) | t }} · {{ (ad.por.nome) | t }}{{ (ad.por.crmv ? ', CRMV ' + ad.por.crmv : '') | t }}</small>
            </div>
          }
        </section>
      }

      <footer class="assinatura">
        @if (prontuario.status === 'finalizado') {
          <div class="linha-assinatura">
            <strong>{{ (prontuario.responsavel.nome) | t }}</strong>
            <span>{{ 'Médico(a)-veterinário(a)' | t }}{{ (prontuario.responsavel.crmv ? ' · CRMV ' + prontuario.responsavel.crmv : '') | t }}</span>
          </div>
          <p>{{ 'Assinado eletronicamente em' | t }} {{ (dataHora(prontuario.finalizadoEm || '')) | t }}</p>
          @if (prontuario.hashFinalizacao) { <p class="hash">{{ 'Código de integridade:' | t }} {{ (prontuario.hashFinalizacao) | t }}</p> }
        } @else {
          <p class="rascunho">{{ 'Rascunho — ainda não assinado' | t }}</p>
        }
      </footer>
    </article>
  `,
  styles: [`
    :host { display: block; }
    .folha { max-width: 760px; margin: 0 auto; padding: 32px 36px; border-radius: 6px; background: #fff; box-shadow: 0 1px 3px rgba(20, 26, 74, .08), 0 12px 32px rgba(20, 26, 74, .10); color: #1f2a44; font-size: 13px; line-height: 1.5; }
    .cabecalho { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding-bottom: 14px; border-bottom: 2px solid #21479B; }
    .logo { height: 34px; }
    .titulo-doc { text-align: right; }
    .titulo-doc h3 { margin: 0; color: #183B72; font-size: 17px; letter-spacing: .01em; }
    .titulo-doc p { margin: 2px 0 0; color: #52627D; font-size: 12px; }

    .identificacao { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1px; margin: 18px 0 14px; border: 1px solid #E1E6F0; border-radius: 8px; background: #E1E6F0; overflow: hidden; }
    .identificacao div { display: grid; padding: 10px 14px; background: #F8FAFD; }
    .identificacao small, .campo small, .sinais th { color: #71809A; font-size: 10px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
    .identificacao strong { color: #10164a; font-size: 14px; }
    .identificacao span { color: #52627D; font-size: 12px; }

    .ocorrencia { margin: 0 0 10px; padding: 8px 12px; border-left: 3px solid #5d6ed3; background: #f4f6fe; font-size: 12px; }
    .ocorrencia span { display: block; color: #6b7389; }

    .sinais { width: 100%; margin: 4px 0 14px; border-collapse: collapse; text-align: center; }
    .sinais th { padding: 6px 4px; border-bottom: 1px solid #E1E6F0; }
    .sinais td { padding: 8px 4px; color: #10164a; font-size: 14px; font-weight: 600; }

    .secao { margin-top: 14px; }
    .secao h4 { display: flex; align-items: center; gap: 8px; margin: 0 0 8px; padding-bottom: 6px; border-bottom: 1px solid #E1E6F0; color: #183B72; font-size: 13px; text-transform: uppercase; letter-spacing: .05em; }
    .secao h4 span { display: inline-grid; place-items: center; width: 22px; height: 22px; border-radius: 4px; background: #21479B; color: #fff; font-size: 12px; }
    .campo { margin-bottom: 8px; }
    .campo p { margin: 1px 0 0; white-space: pre-line; overflow-wrap: anywhere; }
    .receita { margin: 0; padding-left: 20px; }
    .receita li { margin-bottom: 6px; }
    .receita span { display: block; color: #52627D; font-size: 12px; }
    .adendo { margin-bottom: 8px; padding: 8px 12px; border-left: 3px solid #6b46c1; background: #faf7ff; }
    .adendo p { margin: 0; white-space: pre-line; }
    .adendo small { color: #6b7389; font-size: 11px; }

    .assinatura { margin-top: 28px; text-align: center; color: #52627D; font-size: 12px; }
    .linha-assinatura { display: grid; width: 280px; margin: 0 auto 6px; padding-top: 8px; border-top: 1px solid #1f2a44; }
    .linha-assinatura strong { color: #10164a; font-size: 14px; }
    .assinatura p { margin: 2px 0; }
    .hash { font-family: ui-monospace, monospace; font-size: 10px; color: #8892a8; word-break: break-all; }
    .rascunho { color: #b7770f; font-weight: 700; }
    @media (max-width: 600px) { .folha { padding: 20px 16px; } .identificacao { grid-template-columns: 1fr; } }
  `]
})
export class ProntuarioDocumentoComponent {
  @Input({ required: true }) prontuario!: Prontuario;
  @Input({ required: true }) paciente!: PacienteDocumento;

  get modalidade(): string {
    return MODALIDADES.find(m => m.valor === this.prontuario.modalidade)?.rotulo || 'Consulta';
  }

  get sinais(): Linha[] {
    const s = this.prontuario.objetivo.sinais;
    return [
      { rotulo: 'Peso', texto: s.pesoKg ? `${s.pesoKg} kg` : '' },
      { rotulo: 'Temp.', texto: s.temperaturaC ? `${s.temperaturaC} °C` : '' },
      { rotulo: 'FC', texto: s.frequenciaCardiaca ? `${s.frequenciaCardiaca} bpm` : '' },
      { rotulo: 'FR', texto: s.frequenciaRespiratoria ? `${s.frequenciaRespiratoria} mpm` : '' },
      { rotulo: 'TPC', texto: s.tpcSegundos ? `${s.tpcSegundos} s` : '' },
      { rotulo: 'Mucosas', texto: s.mucosas },
      { rotulo: 'Desidrat.', texto: s.desidratacao },
      { rotulo: 'Escore', texto: s.escoreCorporal ? `${s.escoreCorporal}/9` : '' }
    ].filter(l => !!l.texto);
  }

  get secoes(): { letra: string; titulo: string; linhas: Linha[] }[] {
    const p = this.prontuario;
    const limpar = (ls: Linha[]) => ls.map(l => ({ ...l, texto: (l.texto || '').trim() })).filter(l => !!l.texto);
    return [
      { letra: 'S', titulo: 'Subjetivo — relato do tutor', linhas: limpar([
        { rotulo: 'Queixa principal', texto: p.subjetivo.queixaPrincipal },
        { rotulo: 'Histórico', texto: p.subjetivo.historico },
        { rotulo: 'Medicamentos em uso', texto: p.subjetivo.medicamentosEmUso }
      ]) },
      { letra: 'O', titulo: 'Objetivo — exame', linhas: limpar([
        { rotulo: 'Estado geral', texto: p.objetivo.sinais.estadoGeral },
        { rotulo: 'Exame físico', texto: p.objetivo.exameFisico },
        { rotulo: 'Medidas não realizadas', texto: p.objetivo.sinais.motivoSemMedida },
        { rotulo: 'Exames solicitados', texto: p.objetivo.examesSolicitados.join(', ') },
        { rotulo: 'Resultados de exames', texto: p.objetivo.resultadosExames }
      ]) },
      { letra: 'A', titulo: 'Avaliação — diagnóstico', linhas: limpar([
        { rotulo: 'Diagnóstico presuntivo', texto: p.avaliacao.diagnosticoPresuntivo },
        { rotulo: 'Diagnóstico conclusivo', texto: p.avaliacao.diagnosticoConclusivo },
        { rotulo: 'Diagnósticos diferenciais', texto: p.avaliacao.diferenciais }
      ]) },
      { letra: 'P', titulo: 'Plano — conduta', linhas: limpar([
        { rotulo: 'Procedimentos realizados', texto: p.plano.procedimentos.map(x =>
          `${x.descricao} (${this.dataHora(x.realizadoEm)}${x.profissional?.nome ? ' · ' + x.profissional.nome : ''}${x.profissional?.crmv ? ', CRMV ' + x.profissional.crmv : ''})`).join('\n') },
        { rotulo: 'Vacinas aplicadas', texto: p.plano.imunizacoes.map(v =>
          this.juntar([v.vacina, v.fabricante, v.lote ? 'lote ' + v.lote : '', v.proximaDose ? 'próxima dose ' + this.dataBR(v.proximaDose) : ''])).join('\n') },
        { rotulo: 'Orientações ao tutor', texto: p.plano.orientacoes },
        { rotulo: 'Retorno', texto: p.plano.retornoEm ? this.dataBR(p.plano.retornoEm) : '' }
      ]) }
    ];
  }

  juntar(partes: (string | undefined)[]): string {
    return partes.filter(x => !!x && !!String(x).trim()).join(' · ');
  }

  rotuloOcorrencia(tipo: string): string {
    return tipo === 'antecipada' ? 'Consulta antecipada' : tipo === 'reagendada' ? 'Consulta reagendada' : 'Consulta cancelada';
  }

  dataBR(iso: string): string {
    const [ano, mes, dia] = String(iso || '').split('T')[0].split('-');
    return dia ? `${dia}/${mes}/${ano}` : '';
  }

  dataHora(iso: string): string {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    const dois = (n: number) => String(n).padStart(2, '0');
    return `${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${d.getFullYear()} às ${dois(d.getHours())}:${dois(d.getMinutes())}`;
  }
}
