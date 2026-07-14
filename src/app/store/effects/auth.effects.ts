// src/app/store/effects/auth.effects.ts
import { Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { of } from 'rxjs';
import { catchError, map, mergeMap, tap } from 'rxjs/operators';
import { Router } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import * as AuthActions from '../actions/auth.actions';
import { AuthService } from '../../auth/auth.service';

@Injectable()
export class AuthEffects {
  constructor(
    private actions$: Actions,
    private authService: AuthService,
    private router: Router,
    private snackBar: MatSnackBar
  ) {}

  // Login Effect
  login$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AuthActions.login),
      mergeMap(({ credentials }) =>
        this.authService.login(credentials).pipe(
          map((response: any) => {
            if (response.success) {
              return AuthActions.loginSuccess({
                user: response.user,
                token: response.token
              });
            } else {
              return AuthActions.loginFailure({
                error: response.message || 'Login failed'
              });
            }
          }),
          catchError((error) =>
            of(AuthActions.loginFailure({ error: error.message || 'Login failed' }))
          )
        )
      )
    )
  );

  // Login Success Effect
  loginSuccess$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(AuthActions.loginSuccess),
        tap(({ user }) => {
          this.snackBar.open(`Welcome back, ${user.firstName}!`, 'Close', { duration: 3000 });
          this.router.navigate(['/']);
        })
      ),
    { dispatch: false }
  );

  // Login Failure Effect
  loginFailure$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(AuthActions.loginFailure),
        tap(({ error }) => {
          this.snackBar.open(error || 'Login failed. Please try again.', 'Close', { duration: 3000 });
        })
      ),
    { dispatch: false }
  );

  // Register Effect
  register$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AuthActions.register),
      mergeMap(({ data }) =>
        this.authService.register(data).pipe(
          map((response: any) => {
            if (response.success) {
              return AuthActions.registerSuccess({
                user: response.user,
                token: response.token
              });
            } else {
              return AuthActions.registerFailure({
                error: response.message || 'Registration failed'
              });
            }
          }),
          catchError((error) =>
            of(AuthActions.registerFailure({ error: error.message || 'Registration failed' }))
          )
        )
      )
    )
  );

  // Register Success Effect
  registerSuccess$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(AuthActions.registerSuccess),
        tap(() => {
          this.snackBar.open('Registration successful! Welcome!', 'Close', { duration: 3000 });
          this.router.navigate(['/']);
        })
      ),
    { dispatch: false }
  );

  // Register Failure Effect
  registerFailure$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(AuthActions.registerFailure),
        tap(({ error }) => {
          this.snackBar.open(error || 'Registration failed. Please try again.', 'Close', { duration: 3000 });
        })
      ),
    { dispatch: false }
  );

  // Logout Effect
  logout$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(AuthActions.logout),
        tap(() => {
          localStorage.removeItem('token');
          localStorage.removeItem('currentUser');
          this.snackBar.open('Logged out successfully', 'Close', { duration: 2000 });
          this.router.navigate(['/login']);
        }),
        map(() => AuthActions.logoutSuccess())
      )
  );

  // Check Session Effect
  checkSession$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AuthActions.checkSession),
      map(() => {
        const token = localStorage.getItem('token');
        const savedUser = localStorage.getItem('currentUser');
        
        if (token && savedUser) {
          try {
            const user = JSON.parse(savedUser);
            return AuthActions.restoreSession({ user });
          } catch (e) {
            return AuthActions.clearAuthState();
          }
        }
        return AuthActions.clearAuthState();
      })
    )
  );
}