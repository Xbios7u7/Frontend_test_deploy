import { TestBed, ComponentFixture } from '@angular/core/testing';
import { StatusBadgeComponent } from './status-badge.component';

describe('StatusBadgeComponent', () => {
  let fixture: ComponentFixture<StatusBadgeComponent>;
  let component: StatusBadgeComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StatusBadgeComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(StatusBadgeComponent);
    component = fixture.componentInstance;
  });

  it('should render active state with default label', () => {
    component.isActive = true;
    fixture.detectChanges();

    const badge = fixture.nativeElement.querySelector('.status-badge') as HTMLElement;
    expect(badge.classList.contains('status-badge--active')).toBeTrue();
    expect(badge.textContent?.trim()).toContain('Activo');
  });

  it('should render inactive state with custom label', () => {
    component.isActive = false;
    component.inactiveLabel = 'Deshabilitado';
    fixture.detectChanges();

    const badge = fixture.nativeElement.querySelector('.status-badge') as HTMLElement;
    expect(badge.classList.contains('status-badge--inactive')).toBeTrue();
    expect(badge.textContent?.trim()).toContain('Deshabilitado');
  });
});

