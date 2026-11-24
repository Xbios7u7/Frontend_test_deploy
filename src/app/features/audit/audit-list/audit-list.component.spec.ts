import { TestBed, ComponentFixture } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, Router } from '@angular/router';
import { of } from 'rxjs';
import AuditListComponent from './audit-list.component';
import { AuditService } from '../services/audit.service';
import { AuthService } from '../../../core/auth';

describe('AuditListComponent', () => {
  let fixture: ComponentFixture<AuditListComponent>;
  let component: AuditListComponent;
  let auditServiceMock: { findAll: jasmine.Spy; findAllByArea: jasmine.Spy };

  const mockLogsPage = {
    data: [
      {
        id: 'log-1',
        userId: 'u1',
        action: 'data.created',
        entity: 'resources',
        entityId: 'r1',
        areaId: 'a1',
        ipAddress: '127.0.0.1',
        metadata: { name: 'Manual SGAR' },
        createdAt: '2026-11-16T12:00:00Z',
      },
    ],
    total: 1,
    page: 1,
    limit: 20,
    totalPages: 1,
    hasNextPage: false,
    hasPreviousPage: false,
  };

  const setup = async (areaScoped: boolean) => {
    auditServiceMock = {
      findAll: jasmine.createSpy('findAll').and.returnValue(of(mockLogsPage)),
      findAllByArea: jasmine.createSpy('findAllByArea').and.returnValue(of(mockLogsPage)),
    };

    await TestBed.configureTestingModule({
      imports: [AuditListComponent, NoopAnimationsModule],
      providers: [
        { provide: AuditService, useValue: auditServiceMock },
        {
          provide: AuthService,
          useValue: {
            isSuperAdmin: () => !areaScoped,
            isAreaAdmin: () => areaScoped,
            userAreaId: () => (areaScoped ? 'a1' : null),
            userAreaName: () => (areaScoped ? 'TI' : null),
            profile: () => ({ id: 'u1', areaId: areaScoped ? 'a1' : null, area: areaScoped ? { id: 'a1', name: 'TI' } : null }),
          },
        },
        { provide: Router, useValue: { url: areaScoped ? '/mi-area/audit' : '/audit', navigate: jasmine.createSpy('navigate') } },
        { provide: ActivatedRoute, useValue: { snapshot: { data: { areaScoped } } } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AuditListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  };

  it('should load global audit logs for superadmin', async () => {
    await setup(false);
    expect(component).toBeTruthy();
    expect(auditServiceMock.findAll).toHaveBeenCalled();
    expect(component.auditLogs.length).toBe(1);
  });

  it('should load area-scoped audit logs when areaScoped is true', async () => {
    await setup(true);
    expect(component.isAreaScoped).toBeTrue();
    expect(auditServiceMock.findAllByArea).toHaveBeenCalledWith('a1', jasmine.any(Object));
  });
});
