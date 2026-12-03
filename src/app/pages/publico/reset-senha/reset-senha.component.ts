import { TPipe } from '../../../core/i18n/t.pipe';
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { mensagemDeErro } from '../../../core/utils/mensagem-erro';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-reset-senha',
  standalone: true,
  imports: [TPipe, CommonModule, FormsModule, RouterLink],
  templateUrl: './reset-senha.component.html',
  styleUrls: ['../login/login.component.css', '../recuperar-senha.css']
})
export class ResetSenhaComponent {
  senha = '';
  confirmarSenha = '';

  senhaVisivel = false;
  confirmarVisivel = false;

  erro = '';
  sucesso = '';
  carregando = false;

  constructor(private router: Router, private http: HttpClient) {}

  get temLetraENumero(): boolean {
    return /[a-zA-Z]/.test(this.senha) && /\d/.test(this.senha);
  }

  redefinirSenha() {
    this.erro = '';
    this.sucesso = '';

    if (!this.senha || !this.confirmarSenha) {
      this.erro = 'Preencha todos os campos.';
      return;
    }

    if (this.senha.length < 6) {
      this.erro = 'A senha precisa ter pelo menos 6 caracteres.';
      return;
    }

    if (this.senha !== this.confirmarSenha) {
      this.erro = 'As senhas não conferem.';
      return;
    }

    this.carregando = true;

    const tokenReset = localStorage.getItem('tokenResetJWT');
    
    const httpOptions = {
      withCredentials: true,
      headers: new HttpHeaders({
        'Authorization': tokenReset ? `Bearer ${tokenReset}` : ''
      })
    };

    const dadosPayload = {
      senha1: this.senha.trim(),
      senha2: this.confirmarSenha.trim()
    };

    this.http.put(`${environment.apiUrl}/user/login/alterar-senha`, dadosPayload, httpOptions)
      .subscribe({
        next: () => {
          this.carregando = false;
          this.sucesso = 'Senha redefinida com sucesso!';
          
          localStorage.removeItem('tokenResetJWT');

          setTimeout(() => {
            this.router.navigate(['/login']);
          }, 1500);
        },
        error: (err) => {
          this.carregando = false;
          console.error(err);
          this.erro = mensagemDeErro(err, 'Não foi possível redefinir sua senha. Tente novamente.');
        }
      });
  }
}
