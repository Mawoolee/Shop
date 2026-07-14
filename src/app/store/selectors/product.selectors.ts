// src/app/store/selectors/product.selectors.ts
import { createFeatureSelector, createSelector } from '@ngrx/store';
import { ProductState } from '../reducers/product.reducer';

export const selectProductState = createFeatureSelector<ProductState>('products');

export const selectAllProducts = createSelector(
  selectProductState,
  (state) => state.products
);

export const selectSelectedProduct = createSelector(
  selectProductState,
  (state) => state.selectedProduct
);

export const selectProductsLoading = createSelector(
  selectProductState,
  (state) => state.loading
);

export const selectProductsError = createSelector(
  selectProductState,
  (state) => state.error
);

export const selectProductById = (id: number) => createSelector(
  selectAllProducts,
  (products) => products.find(product => product.id === id)
);

export const selectProductsByCategory = (category: string) => createSelector(
  selectAllProducts,
  (products) => products.filter(product => product.category === category)
);

export const selectProductsCount = createSelector(
  selectAllProducts,
  (products) => products.length
);

export const selectProductsInStock = createSelector(
  selectAllProducts,
  (products) => products.filter(product => (product.inStock || 0) > 0)
);

export const selectProductsOutOfStock = createSelector(
  selectAllProducts,
  (products) => products.filter(product => (product.inStock || 0) === 0)
);

export const selectTopRatedProducts = (count: number) => createSelector(
  selectAllProducts,
  (products) => [...products]
    .filter(p => p.rating && p.rating >= 4.5)
    .sort((a, b) => (b.rating || 0) - (a.rating || 0))
    .slice(0, count)
);

export const selectProductsBySearchTerm = (searchTerm: string) => createSelector(
  selectAllProducts,
  (products) => products.filter(p => 
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (p.description && p.description.toLowerCase().includes(searchTerm.toLowerCase())) ||
    (p.category && p.category.toLowerCase().includes(searchTerm.toLowerCase()))
  )
);