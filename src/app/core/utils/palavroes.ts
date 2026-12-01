/*
 * Filtro de palavrões para campos de texto livre.
 *
 * O texto é normalizado antes de comparar: minúsculas, sem acento, números trocados
 * por letras (p0rr4 -> porra), símbolos tirados (m.e.r.d.a -> merda dentro da palavra)
 * e letras repetidas reduzidas (porrrrra -> porra). A comparação é por palavra inteira,
 * para não pegar palavras normais (ex.: "computador", "cacetinho" de pão não entram).
 *
 * Para incluir uma palavra, adicione na lista abaixo (sem acento, em minúsculas).
 */

const PALAVROES: RegExp[] = [
  /^porr(a|as|inha)$/, /^caralh(o|os|a)$/, /^krl$/, /^crl$/, /^car(a|e)i$/,
  /^merd(a|as|inha)$/, /^bost(a|as)$/,
  /^fod(a|as|ase|asse|er|endo|eu|ido|ida|ao|ona|inha)$/, /^fud(er|endo|eu|ido|ida)$/,
  /^put(a|as|o|os|aria|arias|inha|ona)$/, /^pqp$/, /^fdp$/, /^vsf$/, /^tnc$/, /^vtnc$/, /^pnc$/,
  /^cu$/, /^cuz(ao|oes|inho)$/, /^arrombad(o|a|os|as)$/,
  /^bucet(a|as|inha)$/, /^bct$/, /^xot(a|ota)$/, /^xoxot(a|as)$/, /^xerec(a|as)$/, /^piroc(a|as|ao)$/,
  /^punhet(a|as|eiro)$/, /^boquet(e|es)$/, /^siririca$/,
  /^viad(o|os|inho)$/, /^sapatao$/, /^traveco$/,
  /^vadi(a|as)$/, /^vagabund(o|a|os|as)$/,
  /^desgracad(o|a|os|as)$/, /^escrot(o|a|os|as)$/, /^canalh(a|as)$/,
  /^otari(o|a|os|as)$/, /^babac(a|as)$/, /^imbecil$/, /^idiot(a|as)$/, /^retardad(o|a|os|as)$/,
  /^corn(o|a|os|as)$/, /^cacete$/,
];

function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a')
    .replace(/5/g, 's').replace(/7/g, 't').replace(/@/g, 'a').replace(/\$/g, 's')
    .replace(/(\w)[.\-_*]+(?=\w)/g, '$1')   // m.e.r.d.a / p-o-r-r-a
    .replace(/(\w)\1{2,}/g, '$1$1');        // porrrrra -> porra
}

export function temPalavrao(texto: string | null | undefined): boolean {
  if (!texto) {
    return false;
  }
  const palavras = normalizar(texto).split(/[^a-z]+/).filter(Boolean);
  return palavras.some(p => {
    // testa a palavra e a versão com letras dobradas reduzidas (porra x pora)
    const simples = p.replace(/(\w)\1+/g, '$1');
    return PALAVROES.some(r => r.test(p) || r.test(simples));
  });
}

export const MSG_PALAVRAO = 'Esse texto tem palavras impróprias. Revise antes de continuar.';
