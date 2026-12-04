import { TPipe } from '../../core/i18n/t.pipe';
import { Component, EventEmitter, OnDestroy, OnInit, Output } from '@angular/core';
import { PLAN_CORES, PLAN_COVERAGE, PLAN_NAMES, PLAN_ORDER, PlanId, SERVICES } from '../../core/plan-coverage';

// ícone de cada serviço no cartão dos planos
const ICONES_SERVICO: Record<string, string> = {
  consulta: 'stethoscope',
  vacinacao: 'vaccines',
  exames: 'labs',
  emergencia: 'emergency',
  banho_tosa: 'shower',
  leva_busca: 'local_taxi'
};

export type AcaoBanner = 'planos' | 'servicos' | 'adocao' | 'agendar';

export type Beneficio = {
  texto: string;    // parte normal
  negrito: string;  // parte em destaque
  icone: string;    // ícone (Material Symbols)
  numero?: string;  // só no formato 'numeros' (ex.: '∞', '2')
};

export type Banner = {
  // 'planos': banner especial que mostra os 4 planos trocando sozinhos
  // 'classico': banner creme com varal, título com selo, pet no meio e painel de checks
  tipo?: 'planos' | 'classico';
  selo?: string;    // palavrinha no selo entre as linhas do título (só no 'classico')
  tema: 'marinho' | 'azul' | 'verde' | 'amarelo';
  etiqueta: string;        // linha pequena de cima (ex.: "plano de saúde")
  titulo: string;          // primeira linha do título
  destaque: string;        // segunda linha, em outra cor
  beneficios: Beneficio[]; // lista do lado direito
  // formato da lista: cada banner usa um diferente
  estilo: 'checks' | 'numeros' | 'etiquetas' | 'pilulas';
  nota?: string;           // texto pequeno no pé
  botao: string;
  acao: AcaoBanner;
  imagem: string;
  // Banner pronto em imagem (feito no Canva/Figma). Quando existir, aparece no lugar do banner em código.
  // Computador: 1080x430 px  ·  Celular: 720x760 px
  imagemComputador?: string;
  imagemCelular?: string;
  // empurra o pet para o lado no computador (px; negativo = esquerda)
  moverFoto?: number;
  // tira o brilho claro em volta do pet (fotos que já vêm com contorno claro)
  semBrilho?: boolean;
};

@Component({
  selector: 'app-banner-carrossel',
  standalone: true,
  imports: [TPipe],
  templateUrl: './banner-carrossel.component.html',
  styleUrl: './banner-carrossel.component.css'
})
export class BannerCarrosselComponent implements OnInit, OnDestroy {

  @Output() acao = new EventEmitter<AcaoBanner>();

  // Para adicionar um banner, é só incluir mais um item aqui
  banners: Banner[] = [
    {
      tipo: 'planos',
      tema: 'marinho',
      etiqueta: 'planos de saúde',
      titulo: 'Um plano pra',
      destaque: 'cada momento',
      beneficios: [],
      estilo: 'checks',
      nota: 'Cobertura mensal por pet. Consulte as condições de cada plano.',
      botao: 'Comparar os planos',
      acao: 'planos',
      imagem: '',
      // imagemComputador: 'assets/img/banners/pc/planos.png'
      // imagemCelular: 'assets/img/banners/celular/planos.png'
    },
    {
      tipo: 'classico',
      tema: 'marinho',
      etiqueta: 'plano de saúde',
      titulo: 'Sem limite',
      selo: 'na',
      destaque: 'emergência',
      beneficios: [
        { texto: 'Consultas com', negrito: 'veterinário', icone: 'check' },
        { texto: 'Vacinas e', negrito: 'reforços', icone: 'check' },
        { texto: 'Banho e tosa', negrito: 'todo mês', icone: 'check' }
      ],
      estilo: 'checks',
      nota: '*Emergência 24h ilimitada em todos os planos. Vacinas a partir do Plano Prata. Consulte as condições de cada plano.',
      botao: 'Conhecer os planos',
      acao: 'planos',
      imagem: 'assets/img/banners/banner-cachorro.webp',
      // imagemComputador: 'assets/img/banners/pc/emergencia.png'
      imagemCelular: 'assets/img/banners/celular/emergencia.png'
    },
    {
      tema: 'verde',
      etiqueta: 'adoção',
      titulo: 'Adote seu',
      destaque: 'melhor amigo',
      beneficios: [
        { texto: 'Pets', negrito: 'esperando um lar', icone: 'home' },
        { texto: 'Conheça', negrito: 'cada pet', icone: 'pets' },
        { texto: 'Adoção', negrito: 'responsável', icone: 'volunteer_activism' }
      ],
      estilo: 'etiquetas',
      nota: 'Com indicação da ONG Amigo não se compra.',
      botao: 'Conhecer os pets',
      acao: 'adocao',
      imagem: 'assets/img/banners/banner-dupla.webp',
      // imagemComputador: 'assets/img/banners/pc/adocao.png'
      imagemCelular: 'assets/img/banners/celular/adocao.png'
    },
    {
      tema: 'amarelo',
      etiqueta: 'banho e tosa',
      titulo: 'Pet cheiroso',
      destaque: 'e feliz',
      beneficios: [
        { texto: 'A partir de', negrito: 'R$ 40', icone: 'sell' },
        { texto: 'Banho, secagem e', negrito: 'corte de unhas', icone: 'shower' },
        { texto: 'Leva e busca', negrito: 'do seu pet', icone: 'local_taxi' }
      ],
      estilo: 'pilulas',
      nota: 'Valor para porte pequeno (até 9 kg).',
      botao: 'Ver serviços',
      acao: 'servicos',
      imagem: 'assets/img/banners/banner-gatos-cinza-dupla.webp',
      moverFoto: -90,
      // imagemComputador: 'assets/img/banners/pc/banho-tosa.png'
      imagemCelular: 'assets/img/banners/celular/banho-tosa.png'
    }
  ];

  atual = 0;

  // ---------- Carrossel sem fim ----------
  // A lista tem uma cópia do último banner antes do primeiro e uma cópia do primeiro depois do último.
  // Ao chegar numa cópia, depois da animação o trilho pula (sem transição) para o banner real igual.
  posicao = 1;           // posição no trilho (0 = cópia do último, 1..n = reais, n+1 = cópia do primeiro)
  semTransicao = false;
  private timerSalto?: ReturnType<typeof setTimeout>;
  private readonly duracaoTroca = 1150; // deslize (0,6s) + crescimento do banner (0,5s de espera + 0,6s)

  get slides(): { b: Banner; i: number; k: number }[] {
    const n = this.banners.length;
    return [
      { b: this.banners[n - 1], i: n - 1, k: 0 },
      ...this.banners.map((b, i) => ({ b, i, k: i + 1 })),
      { b: this.banners[0], i: 0, k: n + 1 }
    ];
  }
  arrastando = false;
  deslocamento = 0; // px enquanto arrasta com o dedo/mouse

  private timer?: ReturnType<typeof setTimeout>;
  private acabouDeArrastar = false;
  private pausado = false;
  private inicioX = 0;
  private larguraSlide = 1;
  private readonly intervalo = 6000;

  // ---------- Banner dos planos: os 4 planos trocando sozinhos ----------
  readonly planos = PLAN_ORDER.map(id => ({
    id,
    nome: PLAN_NAMES[id].replace('Plano ', ''),
    cor: PLAN_CORES[id],
    // todos os serviços aparecem: os que o plano não cobre ficam apagados
    itens: SERVICES.map(s => {
      const cota = PLAN_COVERAGE[id][s.id];
      return {
        nome: s.nome,
        icone: ICONES_SERVICO[s.id],
        incluso: cota !== undefined,
        cota: cota === undefined ? 'não incluso' : cota === 'ilimitado' ? 'ilimitado' : cota + 'x por mês'
      };
    })
  }));
  planoAtual = 0;
  private timerPlanos?: ReturnType<typeof setInterval>;
  private readonly intervaloPlano = 2500;
  private reduzirMovimento = false;

  // posição de cada cartão na pilha (0 = na frente)
  posicaoPlano(i: number): number {
    return (i - this.planoAtual + this.planos.length) % this.planos.length;
  }

  escolherPlano(i: number): void {
    this.planoAtual = i;
    this.reiniciarPlanos();
  }

  private reiniciarPlanos(): void {
    clearInterval(this.timerPlanos);
    if (this.reduzirMovimento) {
      return;
    }
    this.timerPlanos = setInterval(() => {
      if (!this.arrastando) {
        this.planoAtual = (this.planoAtual + 1) % this.planos.length;
      }
    }, this.intervaloPlano);
  }

  ngOnInit(): void {
    this.reduzirMovimento = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!this.reduzirMovimento) {
      this.agendarProximo();
      this.reiniciarPlanos();
    }
  }

  // No banner dos planos o carrossel espera os 4 planos passarem antes de seguir
  private agendarProximo(): void {
    const espera = this.banners[this.atual]?.tipo === 'planos'
      ? this.intervaloPlano * this.planos.length + 500
      : this.intervalo;
    this.timer = setTimeout(() => {
      if (!this.pausado && !this.arrastando) {
        this.proximo();
      }
      this.agendarProximo();
    }, espera);
  }

  ngOnDestroy(): void {
    clearTimeout(this.timer);
    clearTimeout(this.timerSalto);
    clearInterval(this.timerPlanos);
  }

  // Clique num banner vizinho leva até ele (ignorado logo depois de arrastar)
  clicarSlide(k: number): void {
    if (this.acabouDeArrastar) {
      return;
    }
    this.irParaPosicao(k);
  }

  // pelos pontinhos: vai direto para o banner real
  irPara(i: number): void {
    this.irParaPosicao(i + 1);
  }

  proximo(): void {
    this.irParaPosicao(this.posicao + 1);
  }

  anterior(): void {
    this.irParaPosicao(this.posicao - 1);
  }

  private irParaPosicao(k: number): void {
    const n = this.banners.length;
    // se ainda está numa cópia (salto pendente), salta já antes de andar de novo
    if (this.timerSalto) {
      const passo = k - this.posicao; // direção pedida, antes do salto
      clearTimeout(this.timerSalto);
      this.timerSalto = undefined;
      this.saltar();
      k = this.posicao + passo;
    }
    k = Math.max(0, Math.min(n + 1, k));
    this.posicao = k;
    this.atual = (k - 1 + n) % n;

    // ao chegar no banner dos planos, a animação começa do Bronze
    if (this.banners[this.atual]?.tipo === 'planos') {
      this.planoAtual = 0;
      this.reiniciarPlanos();
    }

    if (k === 0 || k === n + 1) {
      this.timerSalto = setTimeout(() => {
        this.timerSalto = undefined;
        this.saltar();
      }, this.reduzirMovimento ? 0 : this.duracaoTroca);
    }
  }

  // troca a cópia pelo banner real igual, sem animação (ninguém percebe)
  private saltar(): void {
    const n = this.banners.length;
    if (this.posicao !== 0 && this.posicao !== n + 1) {
      return;
    }
    this.semTransicao = true;
    this.posicao = this.posicao === 0 ? n : 1;
    requestAnimationFrame(() => requestAnimationFrame(() => (this.semTransicao = false)));
  }

  pausar(valor: boolean): void {
    this.pausado = valor;
  }

  clicar(b: Banner, i: number): void {
    if (this.acabouDeArrastar) {
      return;
    }
    if (i !== this.atual) {
      this.irPara(i);
      return;
    }
    this.acao.emit(b.acao);
  }

  // ---------- Arrastar (celular e mouse) ----------

  comecarArraste(e: PointerEvent, trilho: HTMLElement): void {
    if (e.pointerType === 'mouse' && e.button !== 0) {
      return;
    }
    this.arrastando = true;
    this.inicioX = e.clientX;
    this.deslocamento = 0;
    const slide = trilho.querySelector('.slide') as HTMLElement | null;
    this.larguraSlide = slide?.offsetWidth || trilho.offsetWidth;
  }

  moverArraste(e: PointerEvent): void {
    if (this.arrastando) {
      this.deslocamento = e.clientX - this.inicioX;
    }
  }

  terminarArraste(): void {
    if (!this.arrastando) {
      return;
    }
    const limite = Math.min(80, this.larguraSlide * 0.15);
    this.acabouDeArrastar = Math.abs(this.deslocamento) > 6;
    setTimeout(() => (this.acabouDeArrastar = false), 0);
    if (this.deslocamento < -limite) {
      this.proximo();
    } else if (this.deslocamento > limite) {
      this.anterior();
    }
    this.arrastando = false;
    this.deslocamento = 0;
  }
}
