/**
 * Consultas que ficaram para trás.
 *
 * Se o dia da consulta já passou e ela não foi finalizada (nem cancelada),
 * ela conta como CANCELADA: some das próximas, não aparece como "em atendimento"
 * e não gasta a cota do plano.
 *
 * Por enquanto isso é feito na tela, ao receber os dados da API. O ideal é o
 * backend também mudar o status no banco (ex.: uma rotina diária).
 */

const STATUS_CANCELADO = 'cancelado';

function hojeISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** A consulta é de um dia que já passou e não foi concluída? */
export function consultaVencida(c: any): boolean {
  const data = String(c?.data_consulta || '').split('T')[0];
  if (!data) {
    return false;
  }
  const status = String(c?.status || '').toLowerCase();
  if (status.includes('final') || status.includes('cancel')) {
    return false;
  }
  return data < hojeISO();
}

/** Devolve a lista com as consultas vencidas marcadas como canceladas. */
// Retorna "any" de propósito: cada tela monta o próprio tipo em cima da lista crua da API.
export function cancelarVencidas(lista: any): any {
  if (!Array.isArray(lista)) {
    return [];
  }
  return lista.map((c: any) => (consultaVencida(c) ? { ...c, status: STATUS_CANCELADO, canceladaPorAtraso: true } : c));
}
