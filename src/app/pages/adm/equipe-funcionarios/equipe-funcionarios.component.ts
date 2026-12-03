import { TPipe } from '../../../core/i18n/t.pipe';
import { SoLetrasDirective } from '../../../core/directives/filtro-campo.directive';
import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { mensagemDeErro } from '../../../core/utils/mensagem-erro';
import { environment } from '../../../environments/environment';

interface Funcionario {
  id: number | string;
  nome: string;
  sobrenome: string;
  cargo: string;
  email: string;
  status: 'Ativo' | 'Inativo';
  avatar: string | null;
  senha?: string;
}

@Component({
  selector: 'app-equipe-funcionarios',
  standalone: true,
  imports: [TPipe, CommonModule, FormsModule, SoLetrasDirective],
  templateUrl: './equipe-funcionarios.component.html',
  styleUrl: './equipe-funcionarios.component.css'
})
export class EquipeFuncionariosComponent implements OnInit {
  busca = '';
  filtroCargo = 'Todos os Cargos';
  filtroStatus = 'Status: Todos';

  paginaAtual = 1;
  itensPorPagina = 6;

  modalAberto = false;
  modoEdicao = false;
  salvando = false;


  mensagemErro = '';
  mensagemSucesso = '';

  funcionarioForm: Funcionario = this.criarFuncionarioVazio();
  funcionarios: Funcionario[] = [];

  fotoPreview: string | ArrayBuffer | null = null;
  fotoArquivo: File | null = null;
  modalRHAberto = false;

  funcionarioParaExcluir: Funcionario | null = null;
  toast: string | null = null;
  private toastTimer: any;

  readonly cargos = [
    { valor: 'Todos os Cargos', rotulo: 'Todos' },
    { valor: 'veterinario', rotulo: 'Veterinários' },
    { valor: 'tosador', rotulo: 'Tosadores' },
    { valor: 'recepcionista', rotulo: 'Recepção' },
    { valor: 'financeiro', rotulo: 'Financeiro' }
  ];

  constructor(private http: HttpClient) {}

  ngOnInit(): void {
    this.carregarFuncionarios();
  }

  carregarFuncionarios(): void {
    this.http.get(`${environment.apiUrl}/adm/listar/funcionario`, { withCredentials: true }).subscribe({
      next: (response: any) => {
        if (response && response.funcionarios) {
          this.funcionarios = response.funcionarios.map((f: any) => ({
            id: f.id_funcionario,
            nome: f.nome,
            sobrenome: f.sobrenome || '',
            cargo: f.especialidade,
            email: f.email,
            status: f.ativo ? 'Ativo' : 'Inativo',
            avatar: f.foto_url
          }));
        }
      },
      error: (err) => console.error('Erro ao buscar funcionários:', err)
    });
  }

  get totalFuncionarios(): number {
    return this.funcionarios.length;
  }

  get veterinariosAtivos(): number {
    return this.funcionarios.filter(f =>
      f.status === 'Ativo' && f.cargo === 'veterinario'
    ).length;
  }

  get equipeApoio(): number {
    return this.funcionarios.filter(f =>
      f.cargo !== 'veterinario'
    ).length;
  }

  get funcionariosFiltrados(): Funcionario[] {
    return this.funcionarios.filter(funcionario => {
      const termo = this.busca.toLowerCase().trim();

      const buscaOk =
        funcionario.nome.toLowerCase().includes(termo) ||
        funcionario.sobrenome.toLowerCase().includes(termo) ||
        funcionario.email.toLowerCase().includes(termo) ||
        funcionario.cargo.toLowerCase().includes(termo);

      const cargoOk =
        this.filtroCargo === 'Todos os Cargos' ||
        funcionario.cargo === this.filtroCargo;

      const statusOk =
        this.filtroStatus === 'Status: Todos' ||
        funcionario.status === this.filtroStatus;

      return buscaOk && cargoOk && statusOk;
    });
  }

  get funcionariosPaginados(): Funcionario[] {
    const inicio = (this.paginaAtual - 1) * this.itensPorPagina;
    return this.funcionariosFiltrados.slice(inicio, inicio + this.itensPorPagina);
  }

  get totalPaginas(): number {
    return Math.ceil(this.funcionariosFiltrados.length / this.itensPorPagina) || 1;
  }

  carregarFoto(event: Event): void {
    this.mensagemErro = '';
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;

    const arquivo = input.files[0];
    if (!arquivo.type.startsWith('image/')) {
      this.mensagemErro = 'Selecione um arquivo de imagem válido (.jpg, .png, .webp).';
      return;
    }

    this.fotoArquivo = arquivo;
    const reader = new FileReader();
    reader.onload = () => { this.fotoPreview = reader.result; };
    reader.readAsDataURL(arquivo);
  }

  abrirNovoFuncionario(): void {
    this.modoEdicao = false;
    this.fotoArquivo = null;
    this.fotoPreview = null;
    this.mensagemErro = '';
    this.mensagemSucesso = '';
    this.funcionarioForm = this.criarFuncionarioVazio();
    this.modalAberto = true;
  }

  editarFuncionario(funcionario: Funcionario): void {
    this.modoEdicao = true;
    this.fotoArquivo = null;
    this.mensagemErro = '';
    this.mensagemSucesso = '';
    this.fotoPreview = funcionario.avatar;
    
    this.funcionarioForm = {
      id: funcionario.id,
      nome: funcionario.nome,
      sobrenome: funcionario.sobrenome ? funcionario.sobrenome.trim() : '',
      cargo: funcionario.cargo,
      email: funcionario.email,
      status: funcionario.status,
      avatar: funcionario.avatar,
      senha: ''
    };
    
    this.modalAberto = true;
  }

  salvarFuncionario(): void {
    this.mensagemErro = '';
    this.mensagemSucesso = '';

    if (!this.funcionarioForm.nome || !this.funcionarioForm.sobrenome || !this.funcionarioForm.email) {
      this.mensagemErro = 'Preencha todos os campos obrigatórios (Nome, Sobrenome e E-mail).';
      return;
    }

    const emailFormatado = this.funcionarioForm.email.trim().toLowerCase();
    if (!emailFormatado.endsWith('@petvitalizfuncionario.com')) {
      this.mensagemErro = 'O e-mail deve ser corporativo contendo o final @petvitalizfuncionario.com';
      return;
    }

    if (!this.modoEdicao && (!this.funcionarioForm.senha || this.funcionarioForm.senha.length < 6)) {
      this.mensagemErro = 'A senha é obrigatória e deve possuir no mínimo 6 dígitos.';
      return;
    }

    this.salvando = true;

    const formData = new FormData();
    formData.append('nome', this.funcionarioForm.nome.trim());
    formData.append('sobrenome', this.funcionarioForm.sobrenome.trim());
    formData.append('email', emailFormatado);
    formData.append('especialidade', this.funcionarioForm.cargo);
    formData.append('ativo', String(this.funcionarioForm.status === 'Ativo'));
    formData.append('senha', this.funcionarioForm.senha || '');

    if (this.fotoArquivo) {
      formData.append('image', this.fotoArquivo);
    }

    if (this.modoEdicao) {
      this.http.put(`${environment.apiUrl}/adm/listar/funcionario/editar/${this.funcionarioForm.id}`, formData, { withCredentials: true }).subscribe({
        next: () => {
          this.mensagemSucesso = 'Colaborador atualizado com sucesso!';
          setTimeout(() => this.finalizarSalvar(), 1200);
        },
        error: (err) => {
          this.salvando = false;
          console.error(err);
          this.mensagemErro = mensagemDeErro(err, 'Erro ao salvar alterações.');
        }
      });
    } else {
      this.http.post(`${environment.apiUrl}/adm/listar/funcionario/cadastrar`, formData, { withCredentials: true }).subscribe({
        next: () => {
          this.mensagemSucesso = 'Colaborador registrado com sucesso!';
          setTimeout(() => this.finalizarSalvar(), 1200);
        },
        error: (err) => {
          this.salvando = false;
          console.error(err);
          this.mensagemErro = typeof err.error === 'string' ? err.error : (err.error?.mensagem || 'Falha ao registrar colaborador.');
        }
      });
    }
  }

  private finalizarSalvar() {
    this.modalAberto = false;
    this.fotoArquivo = null;
    this.fotoPreview = null;
    this.mensagemErro = '';
    this.mensagemSucesso = '';
    this.salvando = false;
    this.carregarFuncionarios();
  }

  excluirFuncionario(funcionario: Funcionario): void {
    this.funcionarioParaExcluir = funcionario;
  }

  cancelarExclusao(): void {
    this.funcionarioParaExcluir = null;
  }

  confirmarExclusao(): void {
    const funcionario = this.funcionarioParaExcluir;
    this.funcionarioParaExcluir = null;

    if (funcionario) {
      this.http.delete(`${environment.apiUrl}/adm/listar/funcionario/excluir/${funcionario.id}`, { withCredentials: true }).subscribe({
        next: () => {
          this.carregarFuncionarios();
        },
        error: (err) => alert(mensagemDeErro(err, 'Não foi possível remover o colaborador.'))
      });
    }
  }

  limparFiltros(): void {
    this.busca = '';
    this.filtroCargo = 'Todos os Cargos';
    this.filtroStatus = 'Status: Todos';
    this.paginaAtual = 1;
  }

  mudarPagina(pagina: number): void {
    if (pagina >= 1 && pagina <= this.totalPaginas) this.paginaAtual = pagina;
  }

  fecharModal(): void { this.modalAberto = false; }
  falarComRH(): void { this.modalRHAberto = true; }
  fecharModalRH(): void { this.modalRHAberto = false; }
  abrirManual(): void { this.mostrarToast('Manual do colaborador aberto.'); }

  mostrarToast(texto: string): void {
    this.toast = texto;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toast = null, 3000);
  }

  get paginas(): number[] {
    return Array.from({ length: this.totalPaginas }, (_, i) => i + 1);
  }

  get funcionariosAtivos(): number {
    return this.funcionarios.filter(f => f.status === 'Ativo').length;
  }

  contagemCargo(cargo: string): number {
    if (cargo === 'Todos os Cargos') return this.funcionarios.length;
    return this.funcionarios.filter(f => f.cargo === cargo).length;
  }

  definirCargo(cargo: string): void {
    this.filtroCargo = cargo;
    this.paginaAtual = 1;
  }

  rotuloCargo(cargo: string): string {
    const mapa: Record<string, string> = {
      veterinario: 'Veterinário',
      tosador: 'Tosador',
      recepcionista: 'Recepcionista',
      financeiro: 'Financeiro'
    };
    return mapa[cargo] || cargo;
  }

  iniciais(f: Funcionario): string {
    return ((f.nome || '').charAt(0) + (f.sobrenome || f.nome || '').charAt(f.sobrenome ? 0 : 1)).toUpperCase();
  }

  private criarFuncionarioVazio(): Funcionario {
    return { id: '', nome: '', sobrenome: '', cargo: 'veterinario', email: '', status: 'Ativo', avatar: null, senha: '' };
  }
}