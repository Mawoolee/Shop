// src/app/product/product-list/product-list.component.ts

import { Component, OnInit, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { Store } from '@ngrx/store';
import { Observable, Subject, of } from 'rxjs';
import { debounceTime, distinctUntilChanged, takeUntil, catchError, map } from 'rxjs/operators';
import { AppState } from '../../store';
import * as ProductActions from '../../store/actions/product.actions';
import { selectAllProducts, selectProductsLoading, selectProductsError } from 'src/app/store/selectors/product.selectors';
import { Product, Category } from 'src/app/models/product';
import { CartService } from 'src/app/cart/cart.service';
import { ProductService } from '../product.service';

@Component({
  selector: 'app-product-list',
  templateUrl: './product-list.component.html',
  styleUrls: ['./product-list.component.css']
})
export class ProductListComponent implements OnInit, OnDestroy {
  // NgRx Observables
  products$: Observable<Product[]>;
  loading$: Observable<boolean>;
  error$: Observable<string | null>;
  
  // Local state for filtering/sorting
  allProducts: Product[] = [];
  filteredProducts: Product[] = [];
  loading: boolean = true;
  error: string | null = null;
  
  categories: Category[] = [];
  selectedCategory: string = 'all';
  
  sortOptions = [
    { value: 'name', label: 'Name A-Z' },
    { value: 'name-desc', label: 'Name Z-A' },
    { value: 'price', label: 'Price: Low to High' },
    { value: 'price-desc', label: 'Price: High to Low' },
    { value: 'rating', label: 'Highest Rated' },
    { value: 'newest', label: 'Newest First' }
  ];
  selectedSort: string = 'name';
  
  searchTerm: string = '';
  private searchSubject = new Subject<string>();
  private destroy$ = new Subject<void>();
  
  currentPage: number = 1;
  itemsPerPage: number = 8;
  totalPages: number = 1;

  private readonly FALLBACK_IMAGE = 'https://via.placeholder.com/200/CCCCCC/666666?text=No+Image';

  constructor(
    private store: Store<AppState>,
    private cartService: CartService,
    private router: Router,
    private productService: ProductService // ✅ Add this
  ) {
    // Initialize NgRx selectors
    this.products$ = this.store.select(selectAllProducts);
    this.loading$ = this.store.select(selectProductsLoading);
    this.error$ = this.store.select(selectProductsError);
  }

  ngOnInit(): void {
    // ✅ Load products via NgRx
    this.store.dispatch(ProductActions.loadProducts());
    
    // ✅ Subscribe to NgRx state with fallback
    this.products$.pipe(
      takeUntil(this.destroy$)
    ).subscribe(products => {
      if (products && products.length > 0) {
        console.log('✅ Products loaded from store:', products.length);
        this.allProducts = products;
        this.extractCategories();
        this.applyFilters();
        this.loading = false;
      } else {
        // ✅ If no products in store, try loading directly from service
        console.log('⚠️ No products in store, loading from service...');
        this.loadProductsDirectly();
      }
    });

    this.loading$.pipe(
      takeUntil(this.destroy$)
    ).subscribe(loading => {
      this.loading = loading;
    });

    this.error$.pipe(
      takeUntil(this.destroy$)
    ).subscribe(error => {
      this.error = error;
      if (error) {
        console.error('Error from NgRx store:', error);
        // ✅ Try loading directly from service
        this.loadProductsDirectly();
      }
    });

    this.setupSearch();
  }

  // ✅ Add method to load products directly from service
  loadProductsDirectly(): void {
    console.log('🔄 Loading products directly from service...');
    this.loading = true;
    
    this.productService.getProducts().subscribe({
      next: (products) => {
        console.log('✅ Products loaded from service:', products?.length || 0);
        if (products && products.length > 0) {
          this.allProducts = products;
          this.extractCategories();
          this.applyFilters();
          this.loading = false;
        } else {
          console.log('⚠️ No products from service, using fallback data...');
          // ✅ Use fallback if no products
          this.allProducts = this.productService['fallbackProducts'] || [];
          this.extractCategories();
          this.applyFilters();
          this.loading = false;
        }
      },
      error: (error) => {
        console.error('❌ Error loading products from service:', error);
        // ✅ Use fallback products
        this.allProducts = this.productService['fallbackProducts'] || [];
        this.extractCategories();
        this.applyFilters();
        this.loading = false;
      }
    });
  }

  ngOnDestroy(): void {
    this.searchSubject.unsubscribe();
    this.destroy$.next();
    this.destroy$.complete();
  }

  setupSearch(): void {
    this.searchSubject.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      takeUntil(this.destroy$)
    ).subscribe(() => {
      this.applyFilters();
    });
  }

  extractCategories(): void {
    const categoryMap = new Map<string, number>();
    
    this.allProducts.forEach(product => {
      const category = product.category || 'Uncategorized';
      categoryMap.set(category, (categoryMap.get(category) || 0) + 1);
    });
    
    this.categories = [
      { id: 0, name: 'All Categories', count: this.allProducts.length }
    ];
    
    const sortedCategories = Array.from(categoryMap.entries())
      .sort((a, b) => b[1] - a[1]);
    
    sortedCategories.forEach(([name, count], index) => {
      this.categories.push({
        id: index + 1,
        name: name,
        count: count
      });
    });
    
    console.log('Categories:', this.categories);
  }

  applyFilters(): void {
    let result = [...this.allProducts];
    
    if (this.selectedCategory !== 'all') {
      result = result.filter(p => p.category === this.selectedCategory);
    }
    
    if (this.searchTerm.trim()) {
      const term = this.searchTerm.toLowerCase().trim();
      result = result.filter(p => 
        p.name.toLowerCase().includes(term) ||
        (p.description && p.description.toLowerCase().includes(term)) ||
        (p.category && p.category.toLowerCase().includes(term))
      );
    }
    
    result = this.sortProducts(result);
    
    this.totalPages = Math.ceil(result.length / this.itemsPerPage);
    if (this.totalPages === 0) this.totalPages = 1;
    this.currentPage = Math.min(this.currentPage, this.totalPages);
    
    const startIndex = (this.currentPage - 1) * this.itemsPerPage;
    this.filteredProducts = result.slice(startIndex, startIndex + this.itemsPerPage);
    
    console.log('Filtered products:', this.filteredProducts.length);
  }

  sortProducts(products: Product[]): Product[] {
    const sorted = [...products];
    switch (this.selectedSort) {
      case 'name':
        return sorted.sort((a, b) => a.name.localeCompare(b.name));
      case 'name-desc':
        return sorted.sort((a, b) => b.name.localeCompare(a.name));
      case 'price':
        return sorted.sort((a, b) => a.price - b.price);
      case 'price-desc':
        return sorted.sort((a, b) => b.price - a.price);
      case 'rating':
        return sorted.sort((a, b) => (b.rating || 0) - (a.rating || 0));
      case 'newest':
        return sorted.sort((a, b) => (b.id || 0) - (a.id || 0));
      default:
        return sorted;
    }
  }

  onCategoryChange(category: string): void {
    this.selectedCategory = category;
    this.currentPage = 1;
    this.applyFilters();
  }

  onSortChange(): void {
    this.currentPage = 1;
    this.applyFilters();
  }

  onSearchChange(term: string): void {
    this.searchTerm = term;
    this.searchSubject.next(term);
    this.currentPage = 1;
  }

  onPageChange(page: number): void {
    if (page >= 1 && page <= this.totalPages) {
      this.currentPage = page;
      this.applyFilters();
    }
  }

  getPageNumbers(): number[] {
    const pages: number[] = [];
    const maxVisible = 5;
    let start = Math.max(1, this.currentPage - Math.floor(maxVisible / 2));
    let end = Math.min(this.totalPages, start + maxVisible - 1);
    
    if (end - start + 1 < maxVisible) {
      start = Math.max(1, end - maxVisible + 1);
    }
    
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    return pages;
  }

  // ✅ View Product - Navigate to details
  viewProduct(id: number | string): void {
    console.log('🔍 Navigating to product:', id);
    if (id) {
      this.router.navigate(['/products', id]);
    }
  }

  addToCart(product: Product, event: Event): void {
    event.stopPropagation();
    console.log('Adding to cart:', product);
    this.cartService.addToCart(product).subscribe({
      next: () => {
        console.log('Product added to cart:', product.name);
      },
      error: (error) => {
        console.error('Error adding to cart:', error);
      }
    });
  }

  getImageUrl(imageName: string): string {
    if (!imageName) {
      return this.FALLBACK_IMAGE;
    }
    if (imageName.startsWith('http://') || imageName.startsWith('https://')) {
      return imageName;
    }
    return `assets/images/${imageName}`;
  }

  onImageError(event: Event, product: Product): void {
    const img = event.target as HTMLImageElement;
    img.src = this.FALLBACK_IMAGE;
  }

  getStarRating(rating: number): string {
    const fullStars = Math.floor(rating);
    const emptyStars = 5 - fullStars;
    return '★'.repeat(fullStars) + '☆'.repeat(emptyStars);
  }

  getTotalFilteredCount(): number {
    let result = [...this.allProducts];
    
    if (this.selectedCategory !== 'all') {
      result = result.filter(p => p.category === this.selectedCategory);
    }
    
    if (this.searchTerm.trim()) {
      const term = this.searchTerm.toLowerCase().trim();
      result = result.filter(p => 
        p.name.toLowerCase().includes(term) ||
        (p.description && p.description.toLowerCase().includes(term))
      );
    }
    
    return result.length;
  }

  clearFilters(): void {
    this.selectedCategory = 'all';
    this.searchTerm = '';
    this.selectedSort = 'name';
    this.currentPage = 1;
    this.searchSubject.next('');
    this.applyFilters();
  }

  // Optional: Manual refresh method
  refreshProducts(): void {
    this.store.dispatch(ProductActions.loadProducts());
    // ✅ Also try direct load
    setTimeout(() => {
      this.loadProductsDirectly();
    }, 500);
  }
}