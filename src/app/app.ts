import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { AuthService } from './auth/auth.service';

interface Movement {
  id: number;
  description: string | null;
  amount: number;
  transactionDate: string;
  transactionType: 'INCOME' | 'EXPENSE';
  accountId: number;
  categories: { categoryId: number; categoryName: string; amount: number }[];
  installments: { id: number; number: number; amount: number; dueDate: string; status: string }[];
}

@Component({
  imports: [RouterLink, RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  private readonly http = inject(HttpClient);
  protected readonly auth = inject(AuthService);
  protected readonly registrationActive = signal(false);
  protected readonly movements = signal<Movement[]>([]);
  protected readonly showOnlyExpenses = signal(false);
  protected readonly state = signal<'idle' | 'loading' | 'success' | 'error'>('idle');
  protected readonly errorMessage = signal('');
  private readonly reloadVersion = signal(0);

  protected readonly visibleMovements = computed(() => this.showOnlyExpenses()
    ? this.movements().filter((movement) => movement.transactionType === 'EXPENSE')
    : this.movements());
  protected readonly totalIncome = computed(() => this.totalFor('INCOME'));
  protected readonly totalExpense = computed(() => this.totalFor('EXPENSE'));

  constructor() {
    effect((onCleanup) => {
      this.reloadVersion();
      const token = this.auth.getAccessToken();
      if (!token) {
        this.movements.set([]);
        this.state.set('idle');
        return;
      }
      this.movements.set([]);
      this.errorMessage.set('');
      this.state.set('loading');
      const request = this.http.get<Movement[]>('http://localhost:8080/movements', {
        headers: { Authorization: `Bearer ${token}` },
      }).subscribe({
        next: (movements) => {
          this.movements.set(movements);
          this.state.set('success');
        },
        error: (error: HttpErrorResponse) => {
          this.errorMessage.set(error.status === 401
            ? 'Sua autenticação não foi aceita (401). Entre novamente.'
            : error.status === 403
              ? 'Você não tem permissão para consultar movimentações (403).'
              : 'Não foi possível carregar as movimentações. Verifique a conexão com o servidor.');
          this.state.set('error');
        },
      });
      onCleanup(() => request.unsubscribe());
    });
  }

  protected async login(): Promise<void> {
    try {
      await this.auth.login();
    } catch {
      this.auth.message.set('Não foi possível iniciar o login. Tente novamente.');
    }
  }

  protected retry(): void {
    this.reloadVersion.update((version) => version + 1);
  }

  protected formatAmount(amount: number): string {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(amount);
  }

  protected formatDate(date: string): string {
    const parsed = new Date(date);
    return Number.isNaN(parsed.getTime()) ? 'Data indisponível' :
      new Intl.DateTimeFormat('pt-BR').format(parsed);
  }

  private totalFor(type: Movement['transactionType']): number {
    return this.movements().filter((movement) => movement.transactionType === type)
      .reduce((total, movement) => total + movement.amount, 0);
  }
}
