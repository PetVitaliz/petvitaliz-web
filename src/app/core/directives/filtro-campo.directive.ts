import { Directive, ElementRef, HostListener, Input } from '@angular/core';

/*
 * Filtros de digitação dos formulários.
 *
 *   <input appSoLetras>                         nomes, raça, espécie: só letras (com acento), espaço, ' e -
 *   <input appSoNumeros>                        só dígitos
 *   <input appSoNumeros [permitirDecimal]="true" [maxDigitos]="3">   ex.: peso 28.5 (vírgula vira ponto)
 *   <input type="number" appSoNumeros [maxDigitos]="7">            valores em R$: bloqueia e/+/- e limita os dígitos
 *
 * Funciona ao digitar, colar e no autocompletar. Quando algo é removido, o campo
 * dispara um novo "input" para o ngModel receber o valor já limpo.
 */

const NAO_LETRA = /[^A-Za-zÀ-ÖØ-öø-ÿ\s'-]/g;

function aplicarFiltro(el: HTMLInputElement | HTMLTextAreaElement, filtro: (v: string) => string): void {
  const antes = el.value;
  const depois = filtro(antes);
  if (antes === depois) {
    return;
  }
  const cursor = (el.selectionStart ?? antes.length) - (antes.length - depois.length);
  el.value = depois;
  try {
    el.setSelectionRange(Math.max(0, cursor), Math.max(0, cursor));
  } catch {
    // alguns tipos de campo não aceitam posicionar o cursor
  }
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

@Directive({
  selector: '[appSoLetras]',
  standalone: true
})
export class SoLetrasDirective {
  constructor(private el: ElementRef<HTMLInputElement | HTMLTextAreaElement>) {}

  @HostListener('input')
  aoDigitar(): void {
    aplicarFiltro(this.el.nativeElement, v => v.replace(NAO_LETRA, ''));
  }
}

@Directive({
  selector: '[appSoNumeros]',
  standalone: true
})
export class SoNumerosDirective {
  @Input() permitirDecimal = false;
  @Input() maxDigitos?: number;

  constructor(private el: ElementRef<HTMLInputElement>) {}

  // Campos type="number" aceitam "e", "+" e "-" (notação científica): bloqueia na tecla
  @HostListener('keydown', ['$event'])
  aoTeclar(e: KeyboardEvent): void {
    if (this.el.nativeElement.type === 'number' && ['e', 'E', '+', '-'].includes(e.key)) {
      e.preventDefault();
    }
  }

  @HostListener('input')
  aoDigitar(): void {
    const el = this.el.nativeElement;
    if (el.type === 'number') {
      // o navegador já não deixa entrar letra; aqui só limita a quantidade de dígitos
      const max = this.maxDigitos;
      if (max) {
        aplicarFiltro(el, v => {
          let r = v;
          while ((r.match(/\d/g) || []).length > max) {
            r = r.slice(0, -1);
          }
          return r.replace(/[.,]$/, '');
        });
      }
      return;
    }
    aplicarFiltro(el, v => this.limpar(v));
  }

  private limpar(valor: string): string {
    const max = this.maxDigitos ?? Infinity;

    if (!this.permitirDecimal) {
      return valor.replace(/\D/g, '').slice(0, max);
    }

    const v = valor.replace(/,/g, '.').replace(/[^\d.]/g, '');
    const ponto = v.indexOf('.');
    if (ponto === -1) {
      return v.slice(0, max);
    }

    let inteiro = v.slice(0, ponto).slice(0, max) || '0';
    const decimais = v.slice(ponto + 1).replace(/\./g, '').slice(0, Math.max(0, max - inteiro.length));
    // parte inteira já usou todos os dígitos: não cabe vírgula
    return inteiro.length >= max ? inteiro : `${inteiro}.${decimais}`;
  }
}
