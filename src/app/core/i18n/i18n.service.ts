import { Injectable, signal } from '@angular/core';
import { DICIONARIO } from './dicionario';

export type Idioma = 'pt' | 'en' | 'es';

export const IDIOMAS: { valor: Idioma; rotulo: string; html: string }[] = [
  { valor: 'pt', rotulo: 'Português', html: 'pt-BR' },
  { valor: 'en', rotulo: 'English', html: 'en' },
  { valor: 'es', rotulo: 'Español', html: 'es' }
];

/**
 * Tradução simples do site (pt, en, es), sem biblioteca extra.
 *
 * A CHAVE é o próprio texto em português. Assim, para traduzir qualquer texto
 * basta usar `{{ 'Meus pets' | t }}` no template e colocar a tradução em dicionario.ts.
 * Texto sem tradução continua aparecendo em português (nada quebra).
 *
 * Parâmetros: `{{ 'Olá, {nome}' | t: { nome: usuario } }}`.
 */
@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly chave = 'petvitaliz.idioma';
  readonly idioma = signal<Idioma>(this.idiomaInicial());

  constructor() {
    this.aplicar(this.idioma());
  }

  definir(idioma: Idioma): void {
    this.idioma.set(idioma);
    try { localStorage.setItem(this.chave, idioma); } catch { /* sem armazenamento */ }
    this.aplicar(idioma);
  }

  /**
   * Traduz um texto em português. Tenta, nesta ordem:
   * 1) o texto exato; 2) o texto sem espaços/pontuação nas pontas;
   * 3) um modelo com partes variáveis ("Consulta de {0}" casa com "Consulta de Thor").
   * Nomes de pessoas e pets não estão no dicionário, então aparecem iguais.
   */
  t(texto: string, params?: Record<string, string | number>): string {
    const idioma = this.idioma();
    let saida = idioma === 'pt' ? texto : this.traduzir(texto, idioma);
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        saida = saida.split(`{${k}}`).join(String(v));
      }
    }
    return saida;
  }

  private cache = new Map<string, string>();
  private modelos: { re: RegExp; chave: string }[] | null = null;

  private traduzir(texto: string, idioma: 'en' | 'es'): string {
    const ck = idioma + '\u0000' + texto;
    const emCache = this.cache.get(ck);
    if (emCache !== undefined) return emCache;
    let r = this.buscar(texto, idioma);
    if (r === null) {
      // pontas: espaços, pontos, dois-pontos, travessões...
      const m = /^([\s·•:,.()\-–—]*)(.*?)([\s·•:,.()\-–—!?]*)$/s.exec(texto);
      if (m && m[2] && m[2] !== texto) {
        const meio = this.buscar(m[2], idioma);
        if (meio !== null) r = m[1] + meio + m[3];
      }
    }
    const final = r ?? texto;
    if (this.cache.size > 5000) this.cache.clear();
    this.cache.set(ck, final);
    return final;
  }

  private buscar(texto: string, idioma: 'en' | 'es'): string | null {
    const exato = DICIONARIO[texto];
    if (exato) return exato[idioma];
    if (!/\d|\s/.test(texto) && texto.length < 3) return null;
    for (const { re, chave } of this.listaModelos()) {
      const m = re.exec(texto);
      if (m) {
        let saida = DICIONARIO[chave][idioma];
        m.slice(1).forEach((v, i) => { saida = saida.split(`{${i}}`).join(v); });
        return saida;
      }
    }
    return null;
  }

  private listaModelos(): { re: RegExp; chave: string }[] {
    if (!this.modelos) {
      const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      this.modelos = Object.keys(DICIONARIO)
        .filter(k => /\{\d\}/.test(k))
        .map(chave => ({
          chave,
          re: new RegExp('^' + chave.split(/\{\d\}/).map(esc).join('(.+?)') + '$', 's')
        }));
    }
    return this.modelos;
  }

  /** Locale para datas e números (toLocaleDateString etc.). */
  locale(): string {
    return IDIOMAS.find(i => i.valor === this.idioma())?.html || 'pt-BR';
  }

  private aplicar(idioma: Idioma): void {
    // Leitores de tela usam o lang para escolher a voz certa
    document.documentElement.lang = IDIOMAS.find(i => i.valor === idioma)?.html || 'pt-BR';
  }

  private idiomaInicial(): Idioma {
    try {
      const salvo = localStorage.getItem(this.chave) as Idioma | null;
      if (salvo && ['pt', 'en', 'es'].includes(salvo)) return salvo;
    } catch { /* ignora */ }
    const nav = (navigator.language || 'pt').slice(0, 2).toLowerCase();
    return nav === 'en' || nav === 'es' ? nav : 'pt';
  }
}
