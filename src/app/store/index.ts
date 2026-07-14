// src/app/store/index.ts

import { ActionReducerMap, MetaReducer } from '@ngrx/store';
import { environment } from '../../environments/environment';

// ✅ Import reducers
import { authReducer, AuthState } from './reducers/auth.reducer';
import { productReducer, ProductState } from './reducers/product.reducer';

export interface AppState {
  auth: AuthState;
  products: ProductState;
}

export const reducers: ActionReducerMap<AppState> = {
  auth: authReducer,
  products: productReducer
};

export const metaReducers: MetaReducer<AppState>[] = !environment.production ? [] : [];