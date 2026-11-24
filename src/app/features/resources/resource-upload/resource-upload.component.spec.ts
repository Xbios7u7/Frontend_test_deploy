import { TestBed, ComponentFixture } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, Router } from '@angular/router';
import { of } from 'rxjs';
import ResourceUploadComponent from './resource-upload.component';
import { ResourcesService } from '../services/resources.service';
import { AuthService } from '../../../core/auth';

describe('ResourceUploadComponent', () => {
  let fixture: ComponentFixture<ResourceUploadComponent>;
  let component: ResourceUploadComponent;
  let resourcesServiceMock: {
    findById: jasmine.Spy;
    uploadFile: jasmine.Spy;
    uploadImage: jasmine.Spy;
    getFileUrl: jasmine.Spy;
    getImageUrl: jasmine.Spy;
  };

  beforeEach(async () => {
    resourcesServiceMock = {
      findById: jasmine.createSpy('findById').and.returnValue(of({
        id: 'res-1',
        name: 'Manual SGAR',
        type: 'DOCUMENT',
        status: 'ACTIVE',
        s3Key: null,
        coverImageUrl: null,
      })),
      uploadFile: jasmine.createSpy('uploadFile').and.returnValue(of({ id: 'res-1', s3Key: 'files/manual.pdf' })),
      uploadImage: jasmine.createSpy('uploadImage').and.returnValue(of({ id: 'res-1', coverImageUrl: 'https://s3/cover.png' })),
      getFileUrl: jasmine.createSpy('getFileUrl').and.returnValue(of({ url: 'https://s3/manual.pdf' })),
      getImageUrl: jasmine.createSpy('getImageUrl').and.returnValue(of({ url: 'https://s3/cover.png' })),
    };

    await TestBed.configureTestingModule({
      imports: [ResourceUploadComponent, NoopAnimationsModule],
      providers: [
        { provide: ResourcesService, useValue: resourcesServiceMock },
        {
          provide: AuthService,
          useValue: {
            isSuperAdmin: () => true,
            isAreaAdmin: () => false,
            isAreaUser: () => false,
            userAreaId: () => null,
          },
        },
        { provide: Router, useValue: { url: '/resources/res-1/upload', navigate: jasmine.createSpy('navigate') } },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => 'res-1' } } } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ResourceUploadComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should load resource metadata on init', () => {
    expect(component).toBeTruthy();
    expect(component.resourceId).toBe('res-1');
    expect(resourcesServiceMock.findById).toHaveBeenCalledWith('res-1');
    expect(component.resource?.name).toBe('Manual SGAR');
  });
});
