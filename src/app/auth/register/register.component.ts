// src/app/auth/register/register.component.ts
import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../auth.service';
import { MatSnackBar } from '@angular/material/snack-bar';

@Component({
  selector: 'app-register',
  templateUrl: './register.component.html',
  styleUrls: ['./register.component.css']
})
export class RegisterComponent implements OnInit {
  registerForm: FormGroup;
  loading: boolean = false;
  hidePassword: boolean = true;
  hideConfirmPassword: boolean = true;
  selectedRole: string = 'customer';
  emailHint: string = '';

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private router: Router,
    private snackBar: MatSnackBar
  ) {
    this.registerForm = this.fb.group({
      firstName: ['', [Validators.required, Validators.minLength(2)]],
      lastName: ['', [Validators.required, Validators.minLength(2)]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', [Validators.required]],
      role: ['customer', [Validators.required]],
      storeName: [''],
      storeDescription: [''],
      phone: [''],
      address: [''],
      city: [''],
      province: [''],
      zipCode: ['']
    }, {
      validator: this.passwordMatchValidator
    });
  }

  ngOnInit(): void {
    if (this.authService.isLoggedIn()) {
      this.router.navigate(['/']);
    }

    // ✅ Update email hint and validations when role changes
    this.registerForm.get('role')?.valueChanges.subscribe((role) => {
      this.selectedRole = role;
      this.updateEmailHint(role);
      
      const storeNameControl = this.registerForm.get('storeName');
      const storeDescriptionControl = this.registerForm.get('storeDescription');
      
      if (role === 'store_owner') {
        storeNameControl?.setValidators([Validators.required, Validators.minLength(3)]);
        storeDescriptionControl?.setValidators([Validators.required, Validators.minLength(10)]);
      } else {
        storeNameControl?.clearValidators();
        storeDescriptionControl?.clearValidators();
      }
      storeNameControl?.updateValueAndValidity();
      storeDescriptionControl?.updateValueAndValidity();
    });

    // ✅ Real-time email validation
    this.registerForm.get('email')?.valueChanges.subscribe(() => {
      this.validateEmail();
    });
  }

  passwordMatchValidator(group: FormGroup): any {
    const password = group.get('password')?.value;
    const confirmPassword = group.get('confirmPassword')?.value;
    return password === confirmPassword ? null : { mismatch: true };
  }

  updateEmailHint(role: string): void {
    switch (role) {
      case 'admin':
        this.emailHint = 'Admin email must end with @lazshopee.com';
        break;
      case 'store_owner':
        this.emailHint = 'Store owner email must end with @laz.com';
        break;
      default:
        this.emailHint = 'Any email is allowed for customers';
    }
  }

  validateEmail(): void {
    const email = this.registerForm.get('email')?.value;
    const role = this.registerForm.get('role')?.value;
    
    if (!email || !role) return;

    const validation = this.authService.validateEmailForRole(email, role);
    if (!validation.valid) {
      this.registerForm.get('email')?.setErrors({ invalidDomain: validation.message });
    } else {
      // Clear the error if it was set
      if (this.registerForm.get('email')?.hasError('invalidDomain')) {
        this.registerForm.get('email')?.setErrors(null);
      }
    }
  }

  getEmailErrorMessage(): string {
    const control = this.registerForm.get('email');
    if (control?.touched && control?.errors) {
      if (control.errors['required']) return 'Email is required';
      if (control.errors['email']) return 'Please enter a valid email address';
      if (control.errors['invalidDomain']) return control.errors['invalidDomain'];
    }
    return '';
  }

  onSubmit(): void {
    if (this.registerForm.invalid) {
      Object.keys(this.registerForm.controls).forEach(key => {
        this.registerForm.get(key)?.markAsTouched();
      });
      
      this.snackBar.open('Please fill in all required fields correctly.', 'Close', { duration: 3000 });
      return;
    }

    const role = this.registerForm.get('role')?.value;
    const email = this.registerForm.get('email')?.value;

    // ✅ Validate email one more time
    const validation = this.authService.validateEmailForRole(email, role);
    if (!validation.valid) {
      this.snackBar.open(validation.message, 'Close', { duration: 5000 });
      return;
    }

    this.loading = true;
    const formData = this.registerForm.value;

    this.authService.register(formData).subscribe({
      next: (response) => {
        this.loading = false;
        if (response.success) {
          this.snackBar.open('Registration successful! 🎉', 'Close', { duration: 3000 });
          this.router.navigate(['/']);
        } else {
          this.snackBar.open(response.message || 'Registration failed', 'Close', { duration: 3000 });
        }
      },
      error: (error) => {
        this.loading = false;
        this.snackBar.open(error.message || 'Registration failed. Please try again.', 'Close', { duration: 3000 });
        console.error('Registration error:', error);
      }
    });
  }

  goToLogin(): void {
    this.router.navigate(['/login']);
  }

  getErrorMessage(field: string): string {
    const control = this.registerForm.get(field);
    if (control?.touched && control?.errors) {
      if (control.errors['required']) return 'This field is required';
      if (control.errors['email']) return 'Please enter a valid email address';
      if (control.errors['minlength']) {
        if (field === 'password') return 'Minimum 6 characters required';
        return `Minimum ${control.errors['minlength'].requiredLength} characters required`;
      }
      if (control.errors['mismatch']) return 'Passwords do not match';
      if (control.errors['invalidDomain']) return control.errors['invalidDomain'];
    }
    return '';
  }

  hasError(field: string): boolean {
    const control = this.registerForm.get(field);
    if (!control) return false;
    return control.touched && control.invalid;
  }

  hasMismatchError(): boolean {
    return this.registerForm.hasError('mismatch') && 
           this.registerForm.get('confirmPassword')?.touched === true;
  }
}