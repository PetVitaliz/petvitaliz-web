import { Component, ElementRef, HostListener, ViewChild } from '@angular/core';
import { I18nService, IDIOMAS, Idioma } from '../../core/i18n/i18n.service';
import { TPipe } from '../../core/i18n/t.pipe';
import { PreferenciasService, TamanhoFonte, Tema } from '../../core/services/preferencias.service';

/**
 * Botão flutuante (canto inferior esquerdo) com idioma, tema e acessibilidade.
 * Aparece em todas as páginas.
 */
@Component({
  selector: 'app-preferencias',
  standalone: true,
  imports: [TPipe],
  template: `
    <button #botao type="button" class="abrir" (click)="alternar()"
      [attr.aria-expanded]="aberto" aria-controls="painel-preferencias"
      [attr.aria-label]="'Idioma, tema e acessibilidade' | t" [title]="'Idioma, tema e acessibilidade' | t">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="4.5" r="2"/><path d="M5 8.5c2.3.7 4.6 1 7 1s4.7-.3 7-1"/><path d="M12 9.5V14"/><path d="m8.5 21 3.5-7 3.5 7"/></svg>
    </button>

    @if (aberto) {
      <div class="fundo" (click)="fechar()"></div>
      <section #painel id="painel-preferencias" class="painel" role="dialog" aria-modal="true" aria-labelledby="titulo-preferencias">
        <header>
          <h2 id="titulo-preferencias">{{ 'Preferências' | t }}</h2>
          <button type="button" class="fechar" (click)="fechar()" [attr.aria-label]="'Fechar' | t">×</button>
        </header>

        <fieldset>
          <legend>{{ 'Idioma' | t }}</legend>
          <div class="opcoes">
            @for (i of idiomas; track i.valor) {
              <button type="button" [class.ativo]="i18n.idioma() === i.valor" [attr.aria-pressed]="i18n.idioma() === i.valor"
                [attr.lang]="i.html" (click)="mudarIdioma(i.valor)">{{ (i.rotulo) | t }}</button>
            }
          </div>
        </fieldset>

        <fieldset>
          <legend>{{ 'Tema' | t }}</legend>
          <div class="opcoes">
            @for (tm of temas; track tm.valor) {
              <button type="button" [class.ativo]="prefs.prefs().tema === tm.valor" [attr.aria-pressed]="prefs.prefs().tema === tm.valor"
                (click)="prefs.atualizar({ tema: tm.valor })">{{ tm.rotulo | t }}</button>
            }
          </div>
        </fieldset>

        <fieldset>
          <legend>{{ 'Tamanho do texto' | t }}</legend>
          <div class="opcoes">
            @for (f of fontes; track f.valor) {
              <button type="button" [class.ativo]="prefs.prefs().fonte === f.valor" [attr.aria-pressed]="prefs.prefs().fonte === f.valor"
                [style.font-size.px]="f.px" (click)="prefs.atualizar({ fonte: f.valor })"
                [attr.aria-label]="f.descricao | t">{{ 'A' | t }}</button>
            }
          </div>
        </fieldset>

        <fieldset class="chaves">
          <legend>{{ 'Acessibilidade' | t }}</legend>
          <label><input type="checkbox" role="switch" [checked]="prefs.prefs().altoContraste"
            (change)="prefs.atualizar({ altoContraste: marcado($event) })" /> {{ 'Alto contraste' | t }}</label>
          <label><input type="checkbox" role="switch" [checked]="prefs.prefs().reduzirMovimento"
            (change)="prefs.atualizar({ reduzirMovimento: marcado($event) })" /> {{ 'Reduzir animações' | t }}</label>
          <label><input type="checkbox" role="switch" [checked]="prefs.prefs().sublinharLinks"
            (change)="prefs.atualizar({ sublinharLinks: marcado($event) })" /> {{ 'Sublinhar links' | t }}</label>
        </fieldset>

        <button type="button" class="restaurar" (click)="prefs.restaurar()">{{ 'Restaurar padrão' | t }}</button>
      </section>
    }
  `,
  styles: [`
    .abrir { position: fixed; left: 16px; bottom: 16px; z-index: 9000; display: grid; place-items: center; width: 48px; height: 48px; border: 0; border-radius: 50%; background: #21479B; color: #fff; box-shadow: 0 4px 14px rgba(16, 22, 74, .3); cursor: pointer; }
    .abrir:hover { background: #183B72; }
    .abrir svg { width: 26px; height: 26px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
    .fundo { position: fixed; inset: 0; z-index: 9001; background: rgba(16, 22, 74, .25); }
    .painel { position: fixed; left: 16px; bottom: 76px; z-index: 9002; display: grid; gap: 14px; width: min(340px, calc(100vw - 32px)); max-height: calc(100vh - 100px); overflow-y: auto; padding: 18px; border-radius: 16px; background: #fff; color: #141a33; box-shadow: 0 16px 48px rgba(16, 22, 74, .25); font-family: Inter, sans-serif; }
    header { display: flex; align-items: center; justify-content: space-between; }
    h2 { margin: 0; font-size: 17px; color: #10164a; }
    .fechar { width: 36px; height: 36px; border: 0; border-radius: 10px; background: #eef1f8; color: #4b5470; font-size: 22px; line-height: 1; cursor: pointer; }
    fieldset { margin: 0; padding: 0; border: 0; }
    legend { margin-bottom: 8px; color: #4b5470; font-size: 12px; font-weight: 700; letter-spacing: .05em; text-transform: uppercase; }
    .opcoes { display: flex; gap: 6px; }
    .opcoes button { flex: 1; min-height: 44px; padding: 0 8px; border: 1px solid #d5dbea; border-radius: 10px; background: #fff; color: #141a33; font: inherit; font-size: 14px; font-weight: 600; cursor: pointer; }
    .opcoes button.ativo { border-color: #21479B; background: #21479B; color: #fff; }
    .chaves { display: grid; gap: 4px; }
    .chaves label { display: flex; align-items: center; gap: 10px; min-height: 40px; font-size: 14px; cursor: pointer; }
    .chaves input { width: 20px; height: 20px; accent-color: #21479B; }
    .restaurar { min-height: 44px; border: 1px solid #d5dbea; border-radius: 10px; background: #f6f8fc; color: #21479B; font: inherit; font-size: 14px; font-weight: 600; cursor: pointer; }
  `]
})
export class PreferenciasComponent {
  @ViewChild('botao') botao?: ElementRef<HTMLButtonElement>;
  @ViewChild('painel') painel?: ElementRef<HTMLElement>;

  aberto = false;
  readonly idiomas = IDIOMAS;
  readonly temas: { valor: Tema; rotulo: string }[] = [
    { valor: 'claro', rotulo: 'Claro' }, { valor: 'escuro', rotulo: 'Escuro' }, { valor: 'sistema', rotulo: 'Automático' }
  ];
  readonly fontes: { valor: TamanhoFonte; px: number; descricao: string }[] = [
    { valor: 100, px: 14, descricao: 'Texto normal' },
    { valor: 115, px: 17, descricao: 'Texto grande' },
    { valor: 130, px: 20, descricao: 'Texto maior' }
  ];

  constructor(public i18n: I18nService, public prefs: PreferenciasService) {}

  alternar(): void {
    this.aberto ? this.fechar() : this.abrir();
  }

  abrir(): void {
    this.aberto = true;
    // Leva o foco para dentro do painel (teclado e leitor de tela)
    setTimeout(() => this.painel?.nativeElement.querySelector<HTMLElement>('button, input')?.focus());
  }

  fechar(): void {
    if (!this.aberto) return;
    this.aberto = false;
    setTimeout(() => this.botao?.nativeElement.focus());
  }

  mudarIdioma(i: Idioma): void {
    this.i18n.definir(i);
  }

  marcado(e: Event): boolean {
    return (e.target as HTMLInputElement).checked;
  }

  @HostListener('document:keydown.escape')
  aoEsc(): void {
    this.fechar();
  }
}
