import { TestBed, ComponentFixture } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, Router } from '@angular/router';
import { of } from 'rxjs';
import AuditDetailComponent from './audit-detail.component';
import { AuditService } from '../services/audit.service';
import { AuthService } from '../../../core/auth';

describe('AuditDetailComponent', () => {
  let fixture: ComponentFixture<AuditDetailComponent>;
  let component: AuditDetailComponent;
  let auditServiceMock: { findById: jasmine.Spy; findByIdByArea: jasmine.Spy };

  beforeEach(async () => {
    auditServiceMock = {
      findById: jasmine.createSpy('findById').and.returnValue(of({
        id: 'log-101',
        userId: 'u1',
        action: 'data.created',
        entity: 'resources',
        entityId: 'r1',
        areaId: null,
        ipAddress: '192.168.1.10',
        metadata: { status: 'ACTIVE', title: 'Manual' },
        createdAt: '2026-11-16T12:00:00Z',
      })),
      findByIdByArea: jasmine.createSpy('findByIdByArea').and.returnValue(of({})),
    };

    await TestBed.configureTestingModule({
      imports: [AuditDetailComponent, NoopAnimationsModule],
      providers: [
        { provide: AuditService, useValue: auditServiceMock },
        { provide: AuthService, useValue: { userAreaId: () => null } },
        { provide: Router, useValue: { url: '/audit/log-101', navigate: jasmine.createSpy('navigate') } },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => 'log-101' } } } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AuditDetailComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should load audit event detail and format JSONB metadata', () => {
    expect(component).toBeTruthy();
    expect(auditServiceMock.findById).toHaveBeenCalledWith('log-101');
    expect(component.auditLog?.ipAddress).toBe('192.168.1.10');

    const formatted = component.formatJson(component.auditLog?.metadata);
    expect(formatted).toContain('"status": "ACTIVE"');
  });
});
