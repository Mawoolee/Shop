// src/app/store/actions/auth.actions.ts
import { createAction, props } from '@ngrx/store';
import { User, LoginCredentials, RegisterData } from '../../models/user';

// Login
export const login = createAction(
  '[Auth] Login',
  props<{ credentials: LoginCredentials }>()
);

export const loginSuccess = createAction(
  '[Auth] Login Success',
  props<{ user: User; token: string }>()
);

export const loginFailure = createAction(
  '[Auth] Login Failure',
  props<{ error: string }>()
);

// Register
export const register = createAction(
  '[Auth] Register',
  props<{ data: RegisterData }>()
);

export const registerSuccess = createAction(
  '[Auth] Register Success',
  props<{ user: User; token: string }>()
);

export const registerFailure = createAction(
  '[Auth] Register Failure',
  props<{ error: string }>()
);

// Logout
export const logout = createAction('[Auth] Logout');
export const logoutSuccess = createAction('[Auth] Logout Success');

// Check session
export const checkSession = createAction('[Auth] Check Session');
export const restoreSession = createAction(
  '[Auth] Restore Session',
  props<{ user: User }>()
);

// Clear state
export const clearAuthState = createAction('[Auth] Clear State');