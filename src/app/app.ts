import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';

interface Movement {
  id: number;
  description: string | null;
  amount: number;
  transactionDate: string;
  transactionType: 'INCOME' | 'EXPENSE';
  accountId: number;
  categories: { categoryId: number; categoryName: string; amount: number }[];
  installments: {
    id: number;
    number: number;
    amount: number;
    dueDate: string;
    status: string;
  }[];
}

@Component({
  imports: [RouterLink, RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  private readonly http = inject(HttpClient);
  protected readonly title = signal('smartfinance-front');
  protected readonly registrationActive = signal(false);
  protected readonly movements = signal<Movement[]>([]);
  protected readonly showOnlyExpenses = signal(false);
  protected readonly visibleMovements = computed(() =>
    this.showOnlyExpenses()
      ? this.movements().filter((movement) => movement.transactionType === 'EXPENSE')
      : this.movements(),
  );
  protected readonly state = signal<'idle' | 'loading' | 'success' | 'error'>('idle');
  protected readonly errorMessage = signal('');

  protected loadMovements(token: string): void {
    const trimmedToken = token.trim();
    if (!trimmedToken) {
      this.movements.set([]);
      this.errorMessage.set('Cole um token para carregar as movimentações.');
      this.state.set('error');
      return;
    }

    this.movements.set([]);
    this.errorMessage.set('');
    this.state.set('loading');
    this.http.get<Movement[]>('http://localhost:8080/movements', {
      headers: { Authorization: `Bearer ${trimmedToken}` },
    }).subscribe({
      next: (movements) => {
        this.movements.set(movements);
        this.state.set('success');
      },
      error: (error: HttpErrorResponse) => {
        this.errorMessage.set(
          error.status === 401
            ? 'Não autorizado (401). Verifique se o token é válido e não expirou.'
            : error.status === 403
              ? 'Acesso negado (403). O usuário não tem permissão para listar movimentações.'
              : 'Não foi possível carregar as movimentações. Verifique a conexão com o servidor.',
        );
        this.state.set('error');
      },
    });
  }
}
