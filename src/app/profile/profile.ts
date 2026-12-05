import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, effect, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, ValidatorFn, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { AuthService } from '../auth/auth.service';

interface UserProfile {
  id: number;
  name: string;
  email: string;
  roles: string[];
}

const optionalPassword: ValidatorFn = (control) => {
  const value = String(control.value ?? '');
  return !value.trim() || value.length >= 6 ? null : { minlength: true };
};

@Component({
  selector: 'app-profile',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './profile.html',
  styleUrl: './profile.css',
})
export class Profile {
  private readonly http = inject(HttpClient);
  protected readonly auth = inject(AuthService);
  protected readonly profile = signal<UserProfile | null>(null);
  protected readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly success = signal('');
  private readonly reloadVersion = signal(0);
  private saveRequest?: Subscription;
  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/.*\S.*/)] }),
    password: new FormControl('', { nonNullable: true, validators: [optionalPassword] }),
  });

  constructor() {
    effect((onCleanup) => {
      this.reloadVersion();
      const token = this.auth.getAccessToken();
      this.profile.set(null);
      this.form.reset();
      this.error.set('');
      this.success.set('');
      if (!token) {
        this.state.set('idle');
        return;
      }
      this.state.set('loading');
      const request = this.http.get<UserProfile>('http://localhost:8080/users/me', {
        headers: { Authorization: `Bearer ${token}` },
      }).subscribe({
        next: (profile) => {
          this.profile.set(profile);
          this.form.reset({ name: profile.name, password: '' });
          this.state.set('ready');
        },
        error: (error: HttpErrorResponse) => {
          this.error.set(this.errorMessage(error));
          this.state.set('error');
        },
      });
      onCleanup(() => {
        request.unsubscribe();
        this.saveRequest?.unsubscribe();
        this.saving.set(false);
        this.form.enable();
      });
    });
  }

  protected retry(): void {
    this.reloadVersion.update((version) => version + 1);
  }

  protected async login(): Promise<void> {
    try {
      await this.auth.login();
    } catch {
      this.error.set('Não foi possível iniciar o login. Tente novamente.');
    }
  }

  protected save(): void {
    if (this.saving() || this.state() !== 'ready') return;
    this.error.set('');
    this.success.set('');
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const token = this.auth.getAccessToken();
    if (!token) return;
    const { name, password } = this.form.getRawValue();
    this.saving.set(true);
    this.form.disable();
    this.saveRequest = this.http.put<UserProfile>('http://localhost:8080/users/me', {
      name: name.trim(),
      password: password.trim() ? password : null,
    }, { headers: { Authorization: `Bearer ${token}` } }).subscribe({
      next: (profile) => {
        this.profile.set(profile);
        this.form.reset({ name: profile.name, password: '' });
        this.form.enable();
        this.saving.set(false);
        this.success.set('Perfil atualizado com sucesso.');
      },
      error: (error: HttpErrorResponse) => {
        this.form.enable();
        this.saving.set(false);
        this.error.set(error.status === 422
          ? 'O servidor não aceitou os dados. Verifique o nome e a senha.'
          : this.errorMessage(error));
      },
    });
  }

  private errorMessage(error: HttpErrorResponse): string {
    if (error.status === 401) return 'Sua autenticação não foi aceita (401). Entre novamente.';
    if (error.status === 403) return 'Você não tem permissão para acessar o perfil (403).';
    return 'Não foi possível concluir a operação. Verifique a conexão e tente novamente.';
  }
}
