// src/app/auth/forgot-password/forgot-password.component.ts
import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../auth.service';
import { MatSnackBar } from '@angular/material/snack-bar';

@Component({
  selector: 'app-forgot-password',
  templateUrl: './forgot-password.component.html',
  styleUrls: ['./forgot-password.component.css']
})
export class ForgotPasswordComponent implements OnInit {
  forgotForm: FormGroup;
  loading: boolean = false;
  submitted: boolean = false;
  emailSent: boolean = false;
  errorMessage: string | null = null;

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private router: Router,
    private snackBar: MatSnackBar
  ) {
    this.forgotForm = this.fb.group({
      email: ['', [Validators.required, Validators.email]]
    });
  }

  ngOnInit(): void {
    if (this.authService.isLoggedIn()) {
      this.router.navigate(['/']);
    }
  }

  onSubmit(): void {
    if (this.forgotForm.invalid) {
      this.forgotForm.markAllAsTouched();
      return;
    }

    this.loading = true;
    this.submitted = true;
    this.errorMessage = null;
    const email = this.forgotForm.get('email')?.value;

    this.authService.forgotPassword(email).subscribe({
      next: (response: any) => {
        this.loading = false;
        this.emailSent = true;
        this.snackBar.open(
          'Password reset link sent to your email! Please check your inbox.',
          'Close',
          { duration: 5000 }
        );
        console.log('✅ Password reset email sent:', email);
        
        // ✅ For development - log the reset token
        if (response.resetToken) {
          console.log('🔑 Reset token (for development):', response.resetToken);
          console.log(`🔗 Reset link: http://localhost:4200/reset-password/${response.resetToken}`);
        }
      },
      error: (error) => {
        this.loading = false;
        this.errorMessage = error.message || 'Failed to send reset link. Please try again.';
        this.snackBar.open(
          this.errorMessage ?? 'Failed to send reset link. Please try again.',
          'Close',
          { duration: 5000 }
        );
      }
    });
  }

  goToLogin(): void {
    this.router.navigate(['/login']);
  }

  getErrorMessage(field: string): string {
    const control = this.forgotForm.get(field);
    if (control?.touched && control?.errors) {
      if (control.errors['required']) return 'Email is required';
      if (control.errors['email']) return 'Please enter a valid email address';
    }
    return '';
  }
}