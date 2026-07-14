import { TestBed } from '@angular/core/testing';
import { CanActivateFn } from '@angular/router';

import { storeOwnerGuard } from './store-owner.guard';

describe('storeOwnerGuard', () => {
  const executeGuard: CanActivateFn = (...guardParameters) => 
      TestBed.runInInjectionContext(() => storeOwnerGuard(...guardParameters));

  beforeEach(() => {
    TestBed.configureTestingModule({});
  });

  it('should be created', () => {
    expect(executeGuard).toBeTruthy();
  });
});
