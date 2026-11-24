import { TestBed, ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PageHeaderComponent } from './page-header.component';

describe('PageHeaderComponent', () => {
  let fixture: ComponentFixture<PageHeaderComponent>;
  let component: PageHeaderComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PageHeaderComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(PageHeaderComponent);
    component = fixture.componentInstance;
  });

  it('should render title, subtitle and emit buttonClick', () => {
    component.title = 'Recursos';
    component.subtitle = 'Catálogo corporativo';
    component.buttonLabel = 'Nuevo Recurso';
    spyOn(component.buttonClick, 'emit');

    fixture.detectChanges();

    const titleEl = fixture.nativeElement.querySelector('.page-header__title') as HTMLElement;
    const primaryBtn = fixture.nativeElement.querySelector('.btn--primary') as HTMLButtonElement;
    expect(titleEl.textContent?.trim()).toBe('Recursos');

    primaryBtn.click();
    expect(component.buttonClick.emit).toHaveBeenCalled();
  });
});

