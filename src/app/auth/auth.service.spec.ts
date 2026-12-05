import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth.service';

describe('PKCE login', () => {
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  });

  it('rejects a callback with a different state without requesting a token', async () => {
    sessionStorage.setItem('smartfinance.pkce', JSON.stringify({ state: 'expected', verifier: 'verifier', createdAt: Date.now() }));
    const auth = TestBed.inject(AuthService);
    await expect(auth.finishLogin('http://localhost:4200/auth/callback?code=abc&state=wrong')).rejects.toThrow();
    TestBed.inject(HttpTestingController).expectNone('http://localhost:8080/oauth2/token');
    expect(sessionStorage.getItem('smartfinance.pkce')).toBeNull();
  });

  it('exchanges a verified code without a client secret and keeps the token in memory', async () => {
    sessionStorage.setItem('smartfinance.pkce', JSON.stringify({ state: 'expected', verifier: 'my-verifier', createdAt: Date.now() }));
    const auth = TestBed.inject(AuthService);
    const completed = auth.finishLogin('http://localhost:4200/auth/callback?code=abc&state=expected');
    const http = TestBed.inject(HttpTestingController);
    const request = http.expectOne('http://localhost:8080/oauth2/token');
    const body = new URLSearchParams(request.request.body as string);
    expect(body.get('grant_type')).toBe('authorization_code');
    expect(body.get('code_verifier')).toBe('my-verifier');
    expect(body.has('client_secret')).toBe(false);
    request.flush({ access_token: 'test-token', token_type: 'Bearer', expires_in: 3600 });
    await completed;
    expect(auth.getAccessToken()).toBe('test-token');
    expect(sessionStorage.getItem('smartfinance.pkce')).toBeNull();
    expect(sessionStorage.getItem('test-token')).toBeNull();
    http.verify();
  });
});
