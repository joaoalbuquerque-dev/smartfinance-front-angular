import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Register } from './register';

describe('Cadastro', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Register],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  it('valida os campos antes de enviar', () => {
    const fixture = TestBed.createComponent(Register);
    fixture.detectChanges();
    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Informe seu nome');
    TestBed.inject(HttpTestingController).expectNone('http://localhost:8080/users');
  });

  it('envia os dados e informa o sucesso', () => {
    const fixture = TestBed.createComponent(Register);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    for (const [id, value] of [['name', 'Ana'], ['email', 'ana@example.com'], ['password', 'senha123']]) {
      const input = element.querySelector<HTMLInputElement>(`#${id}`)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }
    element.querySelector('form')!.dispatchEvent(new Event('submit'));
    const http = TestBed.inject(HttpTestingController);
    const request = http.expectOne('http://localhost:8080/users');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ name: 'Ana', email: 'ana@example.com', password: 'senha123' });
    request.flush({ id: 1, name: 'Ana', email: 'ana@example.com', roles: ['ROLE_USER'] });
    fixture.detectChanges();
    expect(element.textContent).toContain('Cadastro realizado com sucesso');
    expect(element.querySelector<HTMLInputElement>('#password')!.value).toBe('');
    http.verify();
  });

  it('informa quando o servidor rejeita os dados', () => {
    const fixture = TestBed.createComponent(Register);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    for (const [id, value] of [['name', 'Ana'], ['email', 'ana@example.com'], ['password', 'senha123']]) {
      const input = element.querySelector<HTMLInputElement>(`#${id}`)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }
    element.querySelector('form')!.dispatchEvent(new Event('submit'));
    TestBed.inject(HttpTestingController).expectOne('http://localhost:8080/users')
      .flush({}, { status: 422, statusText: 'Unprocessable Entity' });
    fixture.detectChanges();
    expect(element.querySelector('[role="alert"]')?.textContent).toContain('servidor não aceitou');
  });
});
