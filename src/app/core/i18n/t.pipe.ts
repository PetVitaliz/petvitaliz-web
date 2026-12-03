import { Pipe, PipeTransform } from '@angular/core';
import { I18nService } from './i18n.service';

/**
 * Traduz um texto em português: `{{ 'Meus pets' | t }}`.
 * Não é "pure" para atualizar na hora quando o idioma muda.
 */
@Pipe({ name: 't', standalone: true, pure: false })
export class TPipe implements PipeTransform {
  constructor(private i18n: I18nService) {}

  transform(texto: unknown, params?: Record<string, string | number>): string {
    if (texto === null || texto === undefined || texto === '') return '';
    // números, datas já formatadas etc. passam direto
    return typeof texto === 'string' ? this.i18n.t(texto, params) : String(texto);
  }
}
