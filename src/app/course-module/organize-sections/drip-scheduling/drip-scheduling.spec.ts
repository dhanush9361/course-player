import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DripScheduling } from './drip-scheduling';

describe('DripScheduling', () => {
  let component: DripScheduling;
  let fixture: ComponentFixture<DripScheduling>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DripScheduling],
    }).compileComponents();

    fixture = TestBed.createComponent(DripScheduling);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
