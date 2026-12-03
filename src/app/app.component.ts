import { Component } from '@angular/core';
import { NgIf } from '@angular/common';
import { Router, RouterOutlet } from '@angular/router';

import { HeaderComponent } from './components/header/header.component';
import { ConfirmarSairComponent } from './components/confirmar-sair/confirmar-sair.component';
import { FooterComponent } from './components/footer/footer.component';
import { AssistenteComponent } from './components/assistente/assistente.component';
import { PreferenciasComponent } from './components/preferencias/preferencias.component';
import { TPipe } from './core/i18n/t.pipe';

import { HeaderFuncionarioComponent } from './pages/funcionario/header-funcionario/header-funcionario.component';
import { HeaderAdmComponent } from './pages/adm/header-adm/header-adm.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [ConfirmarSairComponent, 
    RouterOutlet,
    NgIf,
    HeaderComponent,
    HeaderFuncionarioComponent,
    HeaderAdmComponent,
    FooterComponent,
    AssistenteComponent,
    PreferenciasComponent,
    TPipe
  ],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent {

  constructor(private router: Router) {}

  /** Link "Pular para o conteúdo": leva o foco direto para a área principal. */
  pularParaConteudo(e: Event): void {
    e.preventDefault();
    const alvo = document.getElementById('conteudo');
    alvo?.focus();
    alvo?.scrollIntoView();
  }

  isFuncionarioRoute(): boolean {
    return this.router.url.includes('/funcionario');
  }

  isAdmRoute(): boolean {
    return this.router.url.includes('/adm');
  }

  // Páginas de acesso (login e cadastro): tela cheia, sem header/footer
  isAuthRoute(): boolean {
    const rota = this.router.url.split('?')[0].split('#')[0];
    return ['/login', '/cadastro', '/esqueci-senha', '/reset-senha'].includes(rota);
  }

  isUsuarioRoute(): boolean {
    return this.router.url.includes('/user');
  }
}
