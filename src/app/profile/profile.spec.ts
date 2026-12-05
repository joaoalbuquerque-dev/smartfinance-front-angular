import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { Profile } from './profile';

describe('Perfil', () => {
  const token = signal<string | null>(null);
  const user = { id: 1, name: 'Ana', email: 'ana@example.com', roles: ['ROLE_USER'] };

  beforeEach(async () => {
    token.set('token-de-teste');
    await TestBed.configureTestingModule({
      imports: [Profile],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), {
        provide: AuthService,
        useValue: { authenticated: computed(() => token() !== null), getAccessToken: () => token() },
      }],
    }).compileComponents();
  });

  it('loads the user with the bearer token and saves the name without changing the password', () => {
    const fixture = TestBed.createComponent(Profile);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    const get = http.expectOne('http://localhost:8080/users/me');
    expect(get.request.method).toBe('GET');
    expect(get.request.headers.get('Authorization')).toBe('Bearer token-de-teste');
    get.flush(user);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector<HTMLInputElement>('#profile-email')?.value).toBe('ana@example.com');
    expect(element.querySelector<HTMLInputElement>('#profile-email')?.readOnly).toBe(true);
    const name = element.querySelector<HTMLInputElement>('#profile-name')!;
    name.value = 'Ana Silva';
    name.dispatchEvent(new Event('input'));
    element.querySelector('form')!.dispatchEvent(new Event('submit'));
    const put = http.expectOne('http://localhost:8080/users/me');
    expect(put.request.method).toBe('PUT');
    expect(put.request.headers.get('Authorization')).toBe('Bearer token-de-teste');
    expect(put.request.body).toEqual({ name: 'Ana Silva', password: null });
    put.flush({ ...user, name: 'Ana Silva' });
    fixture.detectChanges();
    expect(element.textContent).toContain('Perfil atualizado com sucesso');
    http.verify();
  });

  it('validates a short password, then sends a valid one and clears it after saving', () => {
    const fixture = TestBed.createComponent(Profile);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('http://localhost:8080/users/me').flush(user);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const password = element.querySelector<HTMLInputElement>('#profile-password')!;
    password.value = '123';
    password.dispatchEvent(new Event('input'));
    element.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(element.textContent).toContain('A nova senha deve ter pelo menos 6 caracteres.');
    http.expectNone('http://localhost:8080/users/me');
    password.value = 'nova-senha';
    password.dispatchEvent(new Event('input'));
    element.querySelector('form')!.dispatchEvent(new Event('submit'));
    const put = http.expectOne('http://localhost:8080/users/me');
    expect(put.request.body).toEqual({ name: 'Ana', password: 'nova-senha' });
    put.flush(user);
    fixture.detectChanges();
    expect(password.value).toBe('');
    http.verify();
  });

  it('does not request profile data without authentication', () => {
    token.set(null);
    const fixture = TestBed.createComponent(Profile);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Entre na sua conta');
    TestBed.inject(HttpTestingController).expectNone('http://localhost:8080/users/me');
  });

  it('shows a specific message when the profile request is unauthorized', () => {
    const fixture = TestBed.createComponent(Profile);
    fixture.detectChanges();
    TestBed.inject(HttpTestingController).expectOne('http://localhost:8080/users/me')
      .flush({}, { status: 401, statusText: 'Unauthorized' });
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')?.textContent).toContain('401');
  });
});
