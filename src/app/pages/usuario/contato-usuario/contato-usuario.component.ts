import { TPipe } from '../../../core/i18n/t.pipe';
import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { RouterModule } from '@angular/router';
import { mensagemDeErro } from '../../../core/utils/mensagem-erro';
import { MSG_PALAVRAO, temPalavrao } from '../../../core/utils/palavroes';
import { environment } from '../../../environments/environment';

interface Pergunta {
  pergunta: string;
  resposta: string;
}

// As dúvidas mais comuns (as mesmas do app mobile)
const FAQ: Pergunta[] = [
  { pergunta: 'Como mudo de plano?', resposta: 'Em Meu plano, clique em "Mudar de plano". Para um plano maior, a mudança vale na hora e você paga só a diferença. Para um menor, ela acontece na próxima renovação.' },
  { pergunta: 'O plano vale para todos os meus pets?', resposta: 'Não. Cada plano é de um pet. Se você tem mais de um, escolha um plano para cada um em Meu plano.' },
  { pergunta: 'Se eu cancelar, perco os benefícios na hora?', resposta: 'Não. Você continua usando o plano até o fim do ciclo já pago. Depois disso, ele não renova.' },
  { pergunta: 'Quais formas de pagamento são aceitas?', resposta: 'Cartão de crédito (em até 12x), Pix e boleto. No cartão, o plano é ativado na hora; no Pix e no boleto, assim que o pagamento é confirmado.' },
  { pergunta: 'Até quando posso reagendar ou cancelar uma consulta?', resposta: 'Até 24 horas antes do horário marcado. Cancelando dentro desse prazo, sua cota não é consumida.' },
  { pergunta: 'Esqueci minha senha.', resposta: 'Na tela de login, clique em "Esqueci minha senha". Enviamos um código para o seu e-mail.' }
];

@Component({
  selector: 'app-contato-usuario',
  standalone: true,
  imports: [TPipe, CommonModule, FormsModule, RouterModule],
  templateUrl: './contato-usuario.component.html',
  styleUrl: './contato-usuario.component.css'
})
export class ContatoUsuarioComponent implements OnInit {

  readonly telefone = '(11) 4002-8922';
  readonly email = 'equipepetvitaliz@gmail.com';
  readonly linkWhatsapp = 'https://wa.me/551140028922';

  readonly assuntos = ['Meu plano', 'Pagamentos', 'Consultas', 'Meu pet', 'Conta e acesso', 'Emergência', 'Outro assunto'];

  readonly perguntas = FAQ;
  aberta: string | null = null;

  nome = '';
  emailCliente = '';
  contato = { assunto: 'Meu plano', mensagem: '' };

  enviando = false;
  enviada = false;
  erro = '';

  constructor(private http: HttpClient) {}

  ngOnInit(): void {
    try {
      const u = JSON.parse(localStorage.getItem('usuarioLogado') || 'null');
      if (u) {
        this.nome = `${u.nome || ''} ${u.sobrenome || ''}`.trim();
        this.emailCliente = u.email || '';
      }
    } catch { /* sem dados salvos */ }
  }

  alternar(p: string): void {
    this.aberta = this.aberta === p ? null : p;
  }

  enviarMensagem(): void {
    this.erro = '';
    this.enviada = false;
    const texto = this.contato.mensagem.trim();
    if (!this.emailCliente) {
      this.erro = 'Não encontramos o e-mail da sua conta. Entre de novo e tente outra vez.';
      return;
    }
    if (texto.length < 6) {
      this.erro = 'Escreva um pouco mais sobre o que aconteceu (pelo menos 6 caracteres).';
      return;
    }
    if (temPalavrao(texto)) {
      this.erro = MSG_PALAVRAO;
      return;
    }

    this.enviando = true;
    const payload = {
      email: this.emailCliente,
      mensagem: `[Assunto: ${this.contato.assunto}] - ${texto}`
    };

    this.http.post<any>(`${environment.apiUrl}/user/contato`, payload, { withCredentials: true }).subscribe({
      next: () => {
        this.enviando = false;
        this.enviada = true;
        this.contato = { assunto: 'Meu plano', mensagem: '' };
      },
      error: (err) => {
        this.enviando = false;
        this.erro = mensagemDeErro(err, 'Não foi possível enviar sua mensagem agora. Tente de novo.');
      }
    });
  }
}
