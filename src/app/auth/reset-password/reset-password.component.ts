// src/app/auth/reset-password/reset-password.component.ts
import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../auth.service';
import { MatSnackBar } from '@angular/material/snack-bar';

@Component({
  selector: 'app-reset-password',
  template: `
    <div class="reset-password-container">
      <h2>Reset Password</h2>
      <form [formGroup]="resetForm" (ngSubmit)="onSubmit()">
        <mat-form-field appearance="fill" class="full-width">
          <mat-label>New Password</mat-label>
          <input matInput [type]="hidePassword ? 'password' : 'text'" formControlName="password">
          <button mat-icon-button matSuffix (click)="hidePassword = !hidePassword" type="button">
            <mat-icon>{{hidePassword ? 'visibility_off' : 'visibility'}}</mat-icon>
          </button>
          <mat-error>{{ getErrorMessage('password') }}</mat-error>
        </mat-form-field>

        <mat-form-field appearance="fill" class="full-width">
          <mat-label>Confirm Password</mat-label>
          <input matInput [type]="hideConfirmPassword ? 'password' : 'text'" formControlName="confirmPassword">
          <button mat-icon-button matSuffix (click)="hideConfirmPassword = !hideConfirmPassword" type="button">
            <mat-icon>{{hideConfirmPassword ? 'visibility_off' : 'visibility'}}</mat-icon>
          </button>
          <mat-error>{{ getErrorMessage('confirmPassword') }}</mat-error>
        </mat-form-field>

        <button mat-raised-button color="primary" [disabled]="loading || resetSuccess" class="full-width">
          <mat-spinner *ngIf="loading" diameter="20" class="spinner"></mat-spinner>
          {{ loading ? 'Resetting...' : resetSuccess ? 'Password Reset!' : 'Reset Password' }}
        </button>
      </form>
    </div>
  `,
  styles: [`
    .reset-password-container {
      max-width: 400px;
      margin: 50px auto;
      padding: 20px;
    }
    .full-width {
      width: 100%;
      margin-bottom: 16px;
    }
    .spinner {
      display: inline-block;
      margin-right: 8px;
    }
  `]
})
export class ResetPasswordComponent implements OnInit {
  resetForm: FormGroup;
  loading: boolean = false;
  submitted: boolean = false;
  resetSuccess: boolean = false;
  token: string = '';
  hidePassword: boolean = true;
  hideConfirmPassword: boolean = true;

  constructor(
    private fb: FormBuilder,
    private route: ActivatedRoute,
    private router: Router,
    private authService: AuthService,
    private snackBar: MatSnackBar
  ) {
    this.resetForm = this.fb.group({
      password: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', [Validators.required]]
    }, { validator: this.passwordMatchValidator });
  }

  ngOnInit(): void {
    this.token = this.route.snapshot.params['token'] || this.route.snapshot.queryParams['token'];
    console.log('🔑 Reset token:', this.token);
    
    if (!this.token) {
      this.snackBar.open('Invalid reset link. Please request a new one.', 'Close', { duration: 3000 });
      this.router.navigate(['/forgot-password']);
    }
  }

  passwordMatchValidator(g: FormGroup) {
    return g.get('password')?.value === g.get('confirmPassword')?.value
      ? null : { mismatch: true };
  }

  onSubmit(): void {
    if (this.resetForm.invalid) {
      this.resetForm.markAllAsTouched();
      return;
    }

    this.loading = true;
    this.submitted = true;
    const newPassword = this.resetForm.get('password')?.value;

    this.authService.resetPassword(this.token, newPassword).subscribe({
      next: (response: any) => {
        this.loading = false;
        this.resetSuccess = true;
        this.snackBar.open('Password reset successful! Please login.', 'Close', { duration: 3000 });
        setTimeout(() => {
          this.router.navigate(['/login']);
        }, 3000);
      },
      error: (error) => {
        this.loading = false;
        this.snackBar.open(
          error.message || 'Failed to reset password. Please try again.',
          'Close',
          { duration: 5000 }
        );
      }
    });
  }

  getErrorMessage(field: string): string {
    const control = this.resetForm.get(field);
    if (control?.touched && control?.errors) {
      if (control.errors['required']) return 'This field is required';
      if (control.errors['minlength']) return 'Minimum 6 characters required';
      if (control.errors['mismatch']) return 'Passwords do not match';
    }
    return '';
  }
}