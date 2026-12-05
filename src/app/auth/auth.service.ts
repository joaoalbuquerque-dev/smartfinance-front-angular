import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

interface TokenResponse {
  access_token: string;
  expires_in: number;
  token_type: string;
}

interface PendingLogin {
  state: string;
  verifier: string;
  createdAt: number;
}

const CLIENT_ID = 'smartfinance-angular';
const CALLBACK = 'http://localhost:4200/auth/callback';
const PENDING_KEY = 'smartfinance.pkce';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly accessToken = signal<string | null>(null);
  private expiresAt = 0;
  private expiryTimer?: ReturnType<typeof setTimeout>;
  readonly authenticated = computed(() => this.accessToken() !== null);
  readonly message = signal('');

  async login(): Promise<void> {
    this.message.set('');
    const verifier = this.randomString(32);
    const state = this.randomString(32);
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
    const challenge = this.base64url(new Uint8Array(digest));
    const pending: PendingLogin = { state, verifier, createdAt: Date.now() };
    sessionStorage.setItem(PENDING_KEY, JSON.stringify(pending));
    const params = new URLSearchParams({
      response_type: 'code', client_id: CLIENT_ID, redirect_uri: CALLBACK,
      scope: 'read write', state, code_challenge: challenge, code_challenge_method: 'S256',
    });
    window.location.assign(`http://localhost:8080/oauth2/authorize?${params}`);
  }

  async finishLogin(url: string): Promise<void> {
    const params = new URL(url).searchParams;
    const saved = sessionStorage.getItem(PENDING_KEY);
    sessionStorage.removeItem(PENDING_KEY);
    window.history.replaceState(null, '', '/auth/callback');
    if (!saved) throw new Error('Solicitação de login não encontrada.');
    let pending: PendingLogin;
    try {
      pending = JSON.parse(saved) as PendingLogin;
    } catch {
      throw new Error('Solicitação de login inválida.');
    }
    if (!pending.state || params.get('state') !== pending.state ||
        !pending.verifier || !Number.isFinite(pending.createdAt) ||
        Date.now() - pending.createdAt > 10 * 60 * 1000 || Date.now() < pending.createdAt) {
      throw new Error('Não foi possível validar o retorno do login.');
    }
    if (params.has('error')) throw new Error('O login não foi concluído.');
    const code = params.get('code');
    if (!code) throw new Error('Código de autorização ausente.');
    const body = new URLSearchParams({
      grant_type: 'authorization_code', client_id: CLIENT_ID,
      redirect_uri: CALLBACK, code, code_verifier: pending.verifier,
    });
    const response = await firstValueFrom(this.http.post<TokenResponse>(
      'http://localhost:8080/oauth2/token', body.toString(),
      { headers: new HttpHeaders({ 'Content-Type': 'application/x-www-form-urlencoded' }) },
    ));
    if (!response.access_token || response.token_type.toLowerCase() !== 'bearer' || !(response.expires_in > 0)) {
      throw new Error('Resposta de autenticação inválida.');
    }
    this.expiresAt = Date.now() + response.expires_in * 1000;
    this.message.set('Login realizado com sucesso.');
    this.accessToken.set(response.access_token);
    if (this.expiryTimer) clearTimeout(this.expiryTimer);
    this.scheduleExpiry();
  }

  getAccessToken(): string | null {
    const token = this.accessToken();
    if (!token) return null;
    if (Date.now() >= this.expiresAt) {
      this.accessToken.set(null);
      return null;
    }
    return token;
  }

  private randomString(size: number): string {
    return this.base64url(crypto.getRandomValues(new Uint8Array(size)));
  }

  private scheduleExpiry(): void {
    const remaining = this.expiresAt - Date.now();
    if (remaining <= 0) {
      this.accessToken.set(null);
      this.message.set('Sua sessão expirou. Entre novamente.');
      return;
    }
    this.expiryTimer = setTimeout(() => this.scheduleExpiry(), Math.min(remaining, 2147483647));
  }

  private base64url(bytes: Uint8Array): string {
    return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
}
