import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';

interface UserResponse {
  id: number;
  name: string;
  email: string;
  roles: string[];
}

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './register.html',
  styleUrl: './register.css',
})
export class Register {
  private readonly http = inject(HttpClient);

  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/.*\S.*/)] }),
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(6), Validators.pattern(/.*\S.*/)] }),
  });
  protected readonly submitting = signal(false);
  protected readonly message = signal('');
  protected readonly success = signal(false);

  protected submit(): void {
    if (this.submitting()) return;
    this.message.set('');
    this.success.set(false);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { name, email, password } = this.form.getRawValue();
    this.submitting.set(true);
    this.http.post<UserResponse>('http://localhost:8080/users', {
      name: name.trim(),
      email: email.trim(),
      password,
    }).subscribe({
      next: () => {
        this.form.reset();
        this.success.set(true);
        this.message.set('Cadastro realizado com sucesso.');
        this.submitting.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.message.set(error.status === 422
          ? 'O servidor não aceitou os dados. Confira os campos e tente novamente.'
          : 'Não foi possível concluir o cadastro. Confira os dados e tente novamente.');
        this.submitting.set(false);
      },
    });
  }
}
