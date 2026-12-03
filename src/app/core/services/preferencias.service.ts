import { Injectable, signal } from '@angular/core';

export type Tema = 'claro' | 'escuro' | 'sistema';
export type TamanhoFonte = 100 | 115 | 130;

export interface Preferencias {
  tema: Tema;
  fonte: TamanhoFonte;
  altoContraste: boolean;
  reduzirMovimento: boolean;
  sublinharLinks: boolean;
}

const PADRAO: Preferencias = { tema: 'sistema', fonte: 100, altoContraste: false, reduzirMovimento: false, sublinharLinks: false };

/**
 * Tema (claro/escuro) e acessibilidade. Grava no navegador e aplica como
 * atributos no <html>; o visual fica todo em styles.css.
 */
@Injectable({ providedIn: 'root' })
export class PreferenciasService {
  private readonly chave = 'petvitaliz.preferencias';
  readonly prefs = signal<Preferencias>(this.ler());
  private midiaEscura = window.matchMedia?.('(prefers-color-scheme: dark)');

  constructor() {
    this.aplicar();
    // "Sistema": acompanha o tema do computador/celular
    this.midiaEscura?.addEventListener?.('change', () => this.aplicar());
  }

  atualizar(parcial: Partial<Preferencias>): void {
    this.prefs.set({ ...this.prefs(), ...parcial });
    try { localStorage.setItem(this.chave, JSON.stringify(this.prefs())); } catch { /* ignora */ }
    this.aplicar();
  }

  restaurar(): void {
    this.atualizar({ ...PADRAO });
  }

  /** Tema que está valendo agora (resolve "sistema"). */
  temaEfetivo(): 'claro' | 'escuro' {
    const t = this.prefs().tema;
    if (t === 'sistema') return this.midiaEscura?.matches ? 'escuro' : 'claro';
    return t;
  }

  private aplicar(): void {
    const p = this.prefs();
    const html = document.documentElement;
    html.dataset['tema'] = this.temaEfetivo();
    html.dataset['fonte'] = String(p.fonte);
    html.toggleAttribute('data-alto-contraste', p.altoContraste);
    html.toggleAttribute('data-reduzir-movimento', p.reduzirMovimento);
    html.toggleAttribute('data-sublinhar-links', p.sublinharLinks);
    html.style.colorScheme = this.temaEfetivo() === 'escuro' ? 'dark' : 'light';
  }

  private ler(): Preferencias {
    try {
      const salvo = JSON.parse(localStorage.getItem(this.chave) || 'null');
      return { ...PADRAO, ...(salvo || {}) };
    } catch {
      return { ...PADRAO };
    }
  }
}
