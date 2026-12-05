import { Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from './auth.service';

@Component({
  selector: 'app-auth-callback',
  template: '<p role="status">Concluindo login...</p>',
})
export class Callback implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  async ngOnInit(): Promise<void> {
    try {
      await this.auth.finishLogin(window.location.href);
    } catch {
      this.auth.message.set('Não foi possível concluir o login. Tente novamente.');
    }
    await this.router.navigateByUrl('/');
  }
}
