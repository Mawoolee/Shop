/// <reference types="jasmine" />

import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { ProductService } from './product.service';
import { Product } from '../models/product';

describe('ProductService', () => {
  let service: ProductService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [ProductService]
    });
    service = TestBed.inject(ProductService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should fetch products from API', () => {
    const mockProducts: Product[] = [
      { 
        id: 1, 
        name: 'Product 1', 
        price: 99.99, 
        imageUrl: 'img1.jpg'
      },
      { 
        id: 2, 
        name: 'Product 2', 
        price: 149.99, 
        imageUrl: 'img2.jpg'
      }
    ];

    service.getProducts().subscribe(products => {
      expect(products).toEqual(mockProducts);
      expect(products.length).toBe(2);
    });

    const req = httpMock.expectOne('api/products');
    expect(req.request.method).toBe('GET');
    req.flush(mockProducts);
  });

  it('should handle errors gracefully', () => {
    const errorMessage = 'Failed to load products';
    
    service.getProducts().subscribe({
      next: () => fail('Expected error, got products'),
      error: (error) => {
        expect(error).toBeTruthy();
        expect(error.status).toBe(500);
      }
    });

    const req = httpMock.expectOne('api/products');
    req.flush(errorMessage, { status: 500, statusText: 'Server Error' });
  });
});