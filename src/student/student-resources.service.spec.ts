import { BadRequestException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Test, TestingModule } from '@nestjs/testing';
import { createMockRepository } from '../common/testing/mock-repository';
import { AnonymousQuestion } from '../entities/anonymous-question.entity';
import { FaqEntry } from '../entities/faq-entry.entity';
import { ResourceLink } from '../entities/resource-link.entity';
import {
  looksLikeIdentifier,
  StudentResourcesService,
} from './student-resources.service';
import { StudentContentCacheService } from './student-content-cache.service';

describe('StudentResourcesService', () => {
  const resources = createMockRepository<ResourceLink>();
  const faq = createMockRepository<FaqEntry>();
  const asks = createMockRepository<AnonymousQuestion>();
  const contentCache = {
    getOrSetResources: jest.fn(async (factory: () => Promise<unknown>) =>
      factory(),
    ),
    getOrSetFaq: jest.fn(async (factory: () => Promise<unknown>) => factory()),
    invalidateContent: jest.fn(),
  };
  let service: StudentResourcesService;

  beforeEach(async () => {
    jest.clearAllMocks();
    asks.create = jest.fn((v) => v);
    asks.save = jest.fn(async (v) => v);
    contentCache.getOrSetResources.mockImplementation(
      async (factory: () => Promise<unknown>) => factory(),
    );
    contentCache.getOrSetFaq.mockImplementation(
      async (factory: () => Promise<unknown>) => factory(),
    );

    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        StudentResourcesService,
        { provide: getRepositoryToken(ResourceLink), useValue: resources },
        { provide: getRepositoryToken(FaqEntry), useValue: faq },
        { provide: getRepositoryToken(AnonymousQuestion), useValue: asks },
        { provide: StudentContentCacheService, useValue: contentCache },
      ],
    }).compile();

    service = moduleRef.get(StudentResourcesService);
  });

  it('lists published resources without internal ids', async () => {
    resources.find.mockResolvedValue([
      {
        slug: 'naco-helpline',
        title: 'NACO helpline',
        detail: '1097',
        url: null,
        sortOrder: 1,
      },
    ]);

    const result = await service.listResources();
    expect(result.resources).toEqual([
      {
        id: 'naco-helpline',
        title: 'NACO helpline',
        detail: '1097',
        url: null,
      },
    ]);
  });

  it('lists published FAQ items', async () => {
    faq.find.mockResolvedValue([
      {
        slug: 'water-bottle',
        question: 'Can you get HIV from sharing a water bottle?',
        answer: 'No.',
        category: 'HIV & testing',
        sortOrder: 1,
      },
    ]);

    const result = await service.listFaq();
    expect(result.items[0].id).toBe('water-bottle');
    expect(result.categories).toContain('Consent');
  });

  it('accepts anonymous ask without storing student identity', async () => {
    const result = await service.submitAsk({
      question: 'Can you get HIV from sharing utensils at hostel mess?',
      category: 'HIV & testing',
    });

    expect(result.accepted).toBe(true);
    expect(asks.create).toHaveBeenCalledWith(
      expect.objectContaining({
        category: 'HIV & testing',
        status: 'pending',
      }),
    );
    const payload = asks.create.mock.calls[0][0];
    expect(payload).not.toHaveProperty('studentId');
  });

  it('rejects questions that look like they include identifiers', async () => {
    await expect(
      service.submitAsk({
        question: 'My name is Ananya and I need testing advice please',
        category: 'HIV & testing',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(asks.save).not.toHaveBeenCalled();
  });
});

describe('looksLikeIdentifier', () => {
  it('flags emails and phone numbers', () => {
    expect(looksLikeIdentifier('email me at student@college.edu please')).toBe(
      true,
    );
    expect(looksLikeIdentifier('call 9876543210 tonight')).toBe(true);
    expect(
      looksLikeIdentifier('Can you get HIV from sharing a water bottle?'),
    ).toBe(false);
  });
});
