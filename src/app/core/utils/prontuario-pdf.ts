import { MODALIDADES, Prontuario } from '../services/prontuario.service';

/**
 * Gera o PDF do prontuário pelo próprio navegador (janela de impressão →
 * "Salvar como PDF"). Não precisa de biblioteca extra.
 */

export interface DadosPdfPet {
  nome: string;
  especie?: string;
  sexo?: string;
  idade?: string;
  peso?: string;
  raca?: string;
  pelagem?: string;
  microchip?: string;
  tutor?: string;
  tutorCpf?: string;
  tutorEndereco?: string;
}

const ROTULOS_OCORRENCIA: Record<string, string> = {
  antecipada: 'Consulta antecipada',
  reagendada: 'Consulta reagendada',
  cancelada: 'Consulta cancelada'
};

function esc(texto: string | null | undefined): string {
  return String(texto ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function dataBR(iso: string): string {
  const [ano, mes, dia] = String(iso || '').split('T')[0].split('-');
  return dia ? `${dia}/${mes}/${ano}` : '';
}

function dataHoraBR(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const dois = (n: number) => String(n).padStart(2, '0');
  return `${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${d.getFullYear()} às ${dois(d.getHours())}:${dois(d.getMinutes())}`;
}

function blocoConsulta(p: Prontuario): string {
  const s = p.objetivo.sinais;
  const lista = (itens: string[]) => itens.filter(Boolean).join('\n');
  const campos: [string, string][] = [
    ['Queixa principal', p.subjetivo.queixaPrincipal],
    ['Histórico', p.subjetivo.historico],
    ['Medicamentos em uso', p.subjetivo.medicamentosEmUso],
    ['Estado geral', s.estadoGeral],
    ['Exame físico', p.objetivo.exameFisico],
    ['Medidas não realizadas', s.motivoSemMedida],
    ['Exames solicitados', p.objetivo.examesSolicitados.join(', ')],
    ['Resultados de exames', p.objetivo.resultadosExames],
    ['Diagnóstico presuntivo', p.avaliacao.diagnosticoPresuntivo],
    ['Diagnóstico conclusivo', p.avaliacao.diagnosticoConclusivo],
    ['Diagnósticos diferenciais', p.avaliacao.diferenciais],
    ['Procedimentos realizados', lista(p.plano.procedimentos.map(x =>
      `${x.descricao} (${dataHoraBR(x.realizadoEm)} · ${x.profissional?.nome || ''}${x.profissional?.crmv ? ', CRMV ' + x.profissional.crmv : ''})`))],
    ['Prescrição', lista(p.plano.prescricoes.map(x => [x.medicamento, x.dose, x.via, x.frequencia, x.duracao].filter(Boolean).join(' · ')))],
    ['Vacinas aplicadas', lista(p.plano.imunizacoes.map(v =>
      `${v.vacina}${v.fabricante ? ' · ' + v.fabricante : ''}${v.lote ? ' · lote ' + v.lote : ''}${v.proximaDose ? ' · próxima dose ' + dataBR(v.proximaDose) : ''}`))],
    ['Orientações', p.plano.orientacoes],
    ['Retorno', p.plano.retornoEm ? dataBR(p.plano.retornoEm) : ''],
    ['Laudos anexados', lista(p.anexos.map(a => `${a.nome} (${dataBR(a.enviadoEm)})`))]
  ];
  const sinais = [
    s.pesoKg ? `Peso: <strong>${esc(s.pesoKg)} kg</strong>` : '',
    s.temperaturaC ? `Temperatura: <strong>${esc(s.temperaturaC)} °C</strong>` : '',
    s.frequenciaCardiaca ? `FC: <strong>${esc(s.frequenciaCardiaca)} bpm</strong>` : '',
    s.frequenciaRespiratoria ? `FR: <strong>${esc(s.frequenciaRespiratoria)} mpm</strong>` : '',
    s.tpcSegundos ? `TPC: <strong>${esc(s.tpcSegundos)} s</strong>` : '',
    s.mucosas ? `Mucosas: <strong>${esc(s.mucosas)}</strong>` : '',
    s.desidratacao ? `Desidratação: <strong>${esc(s.desidratacao)}</strong>` : '',
    s.escoreCorporal ? `Escore corporal: <strong>${esc(s.escoreCorporal)}/9</strong>` : ''
  ].filter(Boolean).join('&nbsp;&nbsp;·&nbsp;&nbsp;');

  const ocorrencias = (p.ocorrencias || []).map(o => `
    <div class="oc oc-${esc(o.tipo)}">
      <strong>${esc(ROTULOS_OCORRENCIA[o.tipo] || o.tipo)}</strong>
      <span>${esc(dataHoraBR(o.em))}${o.por ? ' · ' + esc(o.por) : ''}</span>
      ${o.detalhe ? `<p class="oc-det">${esc(o.detalhe)}</p>` : ''}
      <p class="oc-mot">Motivo: ${esc(o.motivo)}</p>
    </div>`).join('');

  const adendos = (p.adendos || []).map(a => `
    <div class="oc oc-reagendada">
      <strong>Adendo</strong>
      <span>${esc(dataHoraBR(a.em))} · ${esc(a.por?.nome || '')}${a.por?.crmv ? ', CRMV ' + esc(a.por.crmv) : ''}</span>
      <p>${esc(a.texto)}</p>
      <p class="oc-mot">Motivo: ${esc(a.motivo)}</p>
    </div>`).join('');

  const corpo = campos
    .filter(([, t]) => t && t.trim())
    .map(([r, t]) => `<div class="campo"><h4>${esc(r)}</h4><p>${esc(t.trim())}</p></div>`)
    .join('');

  const modalidade = MODALIDADES.find(m => m.valor === p.modalidade)?.rotulo || '';
  const assinatura = p.status === 'finalizado'
    ? `<p class="assin">Assinado por ${esc(p.responsavel?.nome || '')}${p.responsavel?.crmv ? ' · CRMV ' + esc(p.responsavel.crmv) : ''}${p.finalizadoEm ? ' em ' + esc(dataHoraBR(p.finalizadoEm)) : ''}${p.hashFinalizacao ? '<br>Código de integridade (SHA-256): ' + esc(p.hashFinalizacao) : ''}</p>`
    : '';

  return `
    <section class="consulta">
      <header>
        <h3>Atendimento de ${esc(dataBR(p.data))}${p.hora ? ' · ' + esc(p.hora) : ''}</h3>
        <span>${esc([modalidade, p.local].filter(Boolean).join(' · '))}<br>${p.responsavel?.nome ? 'Veterinário(a): ' + esc(p.responsavel.nome) : ''}${p.responsavel?.crmv ? ' · CRMV ' + esc(p.responsavel.crmv) : ''}</span>
      </header>
      ${ocorrencias}
      ${sinais ? `<p class="sinais">${sinais}</p>` : ''}
      ${corpo || (ocorrencias ? '' : '<p class="vazio">Sem anotações nesta consulta.</p>')}
      ${adendos}
      ${assinatura}
    </section>`;
}

function montarHtml(pet: DadosPdfPet, prontuarios: Prontuario[]): string {
  const logo = `${window.location.origin}/assets/img/logo.png`;
  const infos = [
    pet.especie ? ['Espécie', pet.especie] : null,
    pet.raca ? ['Raça', pet.raca] : null,
    pet.pelagem ? ['Pelagem', pet.pelagem] : null,
    pet.microchip ? ['Microchip', pet.microchip] : null,
    pet.sexo ? ['Sexo', pet.sexo] : null,
    pet.idade ? ['Idade', pet.idade] : null,
    pet.peso ? ['Peso cadastrado', pet.peso] : null,
    pet.tutor ? ['Tutor', pet.tutor] : null,
    pet.tutorCpf ? ['CPF do tutor', pet.tutorCpf] : null,
    pet.tutorEndereco ? ['Endereço do tutor', pet.tutorEndereco] : null
  ].filter(Boolean) as string[][];

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>Prontuario-${esc(pet.nome)}-${dataBR(new Date().toISOString()).replace(/\//g, '-')}</title>
<style>
  @page { size: A4; margin: 16mm 14mm; }
  * { box-sizing: border-box; }
  body { margin: 0; color: #1f2a44; font: 12px/1.5 'Segoe UI', Arial, sans-serif; }
  .topo { display: flex; align-items: center; justify-content: space-between; padding-bottom: 12px; border-bottom: 2px solid #21479B; }
  .topo img { height: 34px; }
  .topo div { text-align: right; color: #52627D; font-size: 11px; }
  h1 { margin: 18px 0 4px; color: #183B72; font-size: 22px; }
  .sub { margin: 0 0 14px; color: #52627D; }
  .ficha { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px 18px; margin-bottom: 18px; padding: 12px 14px; border: 1px solid #E1E6F0; border-radius: 8px; background: #F6F8FC; }
  .ficha small { display: block; color: #71809A; font-size: 10px; text-transform: uppercase; letter-spacing: .05em; }
  .ficha strong { font-size: 13px; }
  .consulta { margin-bottom: 14px; padding: 12px 14px; border: 1px solid #E1E6F0; border-radius: 8px; page-break-inside: avoid; }
  .consulta header { display: flex; justify-content: space-between; gap: 10px; margin-bottom: 8px; padding-bottom: 6px; border-bottom: 1px solid #EEF2FA; }
  .consulta h3 { margin: 0; color: #183B72; font-size: 14px; }
  .consulta header span { color: #71809A; font-size: 11px; }
  .sinais { margin: 0 0 8px; color: #52627D; }
  .campo { margin-bottom: 8px; }
  .campo h4 { margin: 0; color: #71809A; font-size: 10px; text-transform: uppercase; letter-spacing: .05em; }
  .campo p { margin: 2px 0 0; white-space: pre-line; }
  .oc { margin-bottom: 8px; padding: 6px 10px; border-left: 3px solid #5d6ed3; border-radius: 6px; background: #eef1ff; }
  .oc-reagendada { border-left-color: #6b46c1; background: #f4effd; }
  .oc-cancelada { border-left-color: #d64545; background: #fdeeee; }
  .oc span { margin-left: 6px; color: #71809A; font-size: 11px; }
  .oc p { margin: 2px 0 0; }
  .oc-mot { font-style: italic; }
  .vazio { margin: 0; color: #71809A; }
  .assin { margin: 8px 0 0; padding-top: 6px; border-top: 1px dashed #E1E6F0; color: #52627D; font-size: 10.5px; word-break: break-all; }
  .consulta header span { text-align: right; }
  .rodape { margin-top: 18px; padding-top: 8px; border-top: 1px solid #E1E6F0; color: #98a0b6; font-size: 10px; text-align: center; }
</style>
</head>
<body>
  <div class="topo">
    <img src="${logo}" alt="PetVitaliz">
    <div>PetVitaliz · Clínica veterinária<br>Emitido em ${esc(dataHoraBR(new Date().toISOString()))}</div>
  </div>
  <h1>Prontuário · ${esc(pet.nome)}</h1>
  <p class="sub">Cópia do prontuário médico-veterinário · ${prontuarios.length} ${prontuarios.length === 1 ? 'registro' : 'registros'} de atendimento, em ordem cronológica</p>
  ${infos.length ? `<div class="ficha">${infos.map(([r, v]) => `<div><small>${esc(r)}</small><strong>${esc(v)}</strong></div>`).join('')}</div>` : ''}
  ${[...prontuarios].sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora)).map(blocoConsulta).join('')}
  <p class="rodape">Documento gerado pelo site PetVitaliz. Em caso de dúvida, fale com a clínica: (11) 4002-8922 · equipepetvitaliz@gmail.com</p>
</body>
</html>`;
}

/** Abre a janela de impressão do navegador; lá o tutor escolhe "Salvar como PDF". */
export function baixarProntuarioPdf(pet: DadosPdfPet, prontuarios: Prontuario[]): void {
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument;
  const janela = iframe.contentWindow;
  if (!doc || !janela) {
    iframe.remove();
    return;
  }
  doc.open();
  doc.write(montarHtml(pet, prontuarios));
  doc.close();

  // O Chrome usa o título da página como nome do arquivo PDF
  const tituloOriginal = document.title;
  const imprimir = () => {
    document.title = doc.title;
    janela.focus();
    janela.print();
    setTimeout(() => {
      document.title = tituloOriginal;
      iframe.remove();
    }, 1000);
  };
  // espera o logo carregar para ele sair no PDF
  const logo = doc.querySelector('img');
  if (logo && !logo.complete) {
    logo.addEventListener('load', imprimir, { once: true });
    logo.addEventListener('error', imprimir, { once: true });
  } else {
    setTimeout(imprimir, 50);
  }
}
