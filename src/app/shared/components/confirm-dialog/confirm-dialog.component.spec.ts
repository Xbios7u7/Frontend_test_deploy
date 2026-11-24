import { TestBed, ComponentFixture } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { ConfirmDialogComponent, ConfirmDialogData } from './confirm-dialog.component';

describe('ConfirmDialogComponent', () => {
  let fixture: ComponentFixture<ConfirmDialogComponent>;
  let dialogRefSpy: jasmine.SpyObj<MatDialogRef<ConfirmDialogComponent>>;

  const mockData: ConfirmDialogData = {
    title: 'Eliminar recurso',
    message: '¿Está seguro de eliminar este registro?',
    confirmText: 'Sí, eliminar',
    cancelText: 'No',
    color: 'warn',
  };

  beforeEach(async () => {
    dialogRefSpy = jasmine.createSpyObj<MatDialogRef<ConfirmDialogComponent>>('MatDialogRef', ['close']);

    await TestBed.configureTestingModule({
      imports: [ConfirmDialogComponent, NoopAnimationsModule],
      providers: [
        { provide: MatDialogRef, useValue: dialogRefSpy },
        { provide: MAT_DIALOG_DATA, useValue: mockData },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ConfirmDialogComponent);
    fixture.detectChanges();
  });

  it('should display title and message and close with true/false on actions', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.confirm-dialog__title')?.textContent?.trim()).toBe('Eliminar recurso');
    expect(el.querySelector('.confirm-dialog__message')?.textContent?.trim()).toBe('¿Está seguro de eliminar este registro?');

    const buttons = el.querySelectorAll('button');
    buttons[0].click();
    expect(dialogRefSpy.close).toHaveBeenCalledWith(false);

    buttons[1].click();
    expect(dialogRefSpy.close).toHaveBeenCalledWith(true);
  });
});

