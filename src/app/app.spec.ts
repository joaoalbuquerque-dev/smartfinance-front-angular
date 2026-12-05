import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';
import { AuthService } from './auth/auth.service';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render title', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('SmartFinance');
  });

  it('opens registration and returns to the home screen', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    fixture.detectChanges();
    await router.navigateByUrl('/cadastro');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Criar conta');

    await router.navigateByUrl('/');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('h1')?.textContent).toContain('SmartFinance');
  });

  it('loads movements after login and filters expenses', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    sessionStorage.setItem('smartfinance.pkce', JSON.stringify({ state: 'state', verifier: 'verifier', createdAt: Date.now() }));
    const complete = TestBed.inject(AuthService).finishLogin('http://localhost:4200/auth/callback?code=code&state=state');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('http://localhost:8080/oauth2/token').flush({ access_token: 'token', token_type: 'Bearer', expires_in: 3600 });
    await complete;
    fixture.detectChanges();
    const request = http.expectOne('http://localhost:8080/movements');
    expect(request.request.headers.get('Authorization')).toBe('Bearer token');
    request.flush([
      { id: 1, description: 'Mercado', amount: 40, transactionDate: '2026-01-01T12:00:00Z', transactionType: 'EXPENSE', accountId: 1, categories: [], installments: [] },
      { id: 2, description: 'Salário', amount: 100, transactionDate: '2026-01-01T12:00:00Z', transactionType: 'INCOME', accountId: 1, categories: [], installments: [] },
    ]);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Mercado');
    expect(element.textContent).toContain('Salário');
    expect(element.textContent).toContain('100,00');
    const filter = [...element.querySelectorAll('button')].find((button) => button.textContent?.includes('Mostrar só despesas'))!;
    filter.click();
    fixture.detectChanges();
    expect(element.textContent).toContain('Mercado');
    expect(element.textContent).not.toContain('Salário');
    http.verify();
  });

  it('shows authorization errors when automatic loading fails', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    sessionStorage.setItem('smartfinance.pkce', JSON.stringify({ state: 'state', verifier: 'verifier', createdAt: Date.now() }));
    const complete = TestBed.inject(AuthService).finishLogin('http://localhost:4200/auth/callback?code=code&state=state');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('http://localhost:8080/oauth2/token').flush({ access_token: 'token', token_type: 'Bearer', expires_in: 3600 });
    await complete;
    fixture.detectChanges();
    http.expectOne('http://localhost:8080/movements').flush({}, { status: 401, statusText: 'Unauthorized' });
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')?.textContent).toContain('401');
  });
});
