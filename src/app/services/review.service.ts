// src/app/services/review.service.ts

import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import { Review } from '../models/product';
import { environment } from 'src/environments/environment';

@Injectable({
  providedIn: 'root'
})
export class ReviewService {
  private apiUrl = environment.apiUrl + '/reviews';

  constructor(private http: HttpClient) {}

  // ✅ Get reviews for a product
  getProductReviews(productId: string): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/product/${productId}`).pipe(
      tap((response) => {
        console.log('✅ Reviews loaded:', response);
      }),
      catchError((error) => {
        console.error('❌ Error loading reviews:', error);
        return throwError(() => error);
      })
    );
  }

  // ✅ Create a review
  createReview(productId: string, rating: number, comment: string, title?: string): Observable<any> {
    const token = localStorage.getItem('token');
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };
    
    const payload = { productId, rating, comment, title };
    
    return this.http.post<any>(this.apiUrl, payload, { headers }).pipe(
      tap((response) => {
        console.log('✅ Review created:', response);
      }),
      catchError((error) => {
        console.error('❌ Error creating review:', error);
        return throwError(() => error);
      })
    );
  }

  // ✅ Update a review
  updateReview(reviewId: string, rating: number, comment: string, title?: string): Observable<any> {
    const token = localStorage.getItem('token');
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };
    
    const payload = { rating, comment, title };
    
    return this.http.put<any>(`${this.apiUrl}/${reviewId}`, payload, { headers }).pipe(
      tap((response) => {
        console.log('✅ Review updated:', response);
      }),
      catchError((error) => {
        console.error('❌ Error updating review:', error);
        return throwError(() => error);
      })
    );
  }

  // ✅ Delete a review
  deleteReview(reviewId: string): Observable<any> {
    const token = localStorage.getItem('token');
    const headers = {
      'Authorization': `Bearer ${token}`
    };
    
    return this.http.delete<any>(`${this.apiUrl}/${reviewId}`, { headers }).pipe(
      tap((response) => {
        console.log('✅ Review deleted:', response);
      }),
      catchError((error) => {
        console.error('❌ Error deleting review:', error);
        return throwError(() => error);
      })
    );
  }

  // ✅ Get user's reviews
  getMyReviews(): Observable<any> {
    const token = localStorage.getItem('token');
    const headers = {
      'Authorization': `Bearer ${token}`
    };
    
    return this.http.get<any>(`${this.apiUrl}/my-reviews`, { headers }).pipe(
      tap((response) => {
        console.log('✅ User reviews loaded:', response);
      }),
      catchError((error) => {
        console.error('❌ Error loading user reviews:', error);
        return throwError(() => error);
      })
    );
  }
}