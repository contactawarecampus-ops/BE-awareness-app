import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AnonymousQuestion } from '../entities/anonymous-question.entity';
import { FaqEntry } from '../entities/faq-entry.entity';
import { ResourceLink } from '../entities/resource-link.entity';
import { ASK_CATEGORIES } from '../seed/resources-faq.data';
import { SubmitAskDto } from './dto/submit-ask.dto';
import { StudentContentCacheService } from './student-content-cache.service';

const IDENTIFIER_PATTERNS = [
  /\b[\w.+-]+@[\w-]+\.[\w.-]+\b/i,
  /\b(my name is|i am|i'm)\s+[A-Z][a-z]+/i,
  /\b(call me|this is)\s+[A-Z][a-z]+/i,
  /\b\d{10}\b/,
];

@Injectable()
export class StudentResourcesService {
  constructor(
    @InjectRepository(ResourceLink)
    private readonly resources: Repository<ResourceLink>,
    @InjectRepository(FaqEntry)
    private readonly faq: Repository<FaqEntry>,
    @InjectRepository(AnonymousQuestion)
    private readonly asks: Repository<AnonymousQuestion>,
    private readonly contentCache: StudentContentCacheService,
  ) {}

  async listResources() {
    return this.contentCache.getOrSetResources(async () => {
      const rows = await this.resources.find({
        where: { published: true },
        order: { sortOrder: 'ASC' },
        select: ['slug', 'title', 'detail', 'url', 'sortOrder'],
      });

      return {
        resources: rows.map((row) => ({
          id: row.slug,
          title: row.title,
          detail: row.detail,
          url: row.url,
        })),
      };
    });
  }

  async listFaq() {
    return this.contentCache.getOrSetFaq(async () => {
      const rows = await this.faq.find({
        where: { published: true },
        order: { sortOrder: 'ASC' },
        select: ['slug', 'question', 'answer', 'category', 'sortOrder'],
      });

      return {
        categories: [...ASK_CATEGORIES],
        items: rows.map((row) => ({
          id: row.slug,
          question: row.question,
          answer: row.answer,
          category: row.category,
        })),
      };
    });
  }

  /**
   * Stores the question without studentId — auth only gates spam.
   * Rejects text that looks like an identifier.
   */
  async submitAsk(dto: SubmitAskDto) {
    const body = dto.question.trim().replace(/\s+/g, ' ');
    if (body.length < 12) {
      throw new BadRequestException('Question is too short');
    }
    if (looksLikeIdentifier(body)) {
      throw new BadRequestException(
        'Remove anything that could identify you — we answer anonymously and cannot reply directly',
      );
    }

    await this.asks.save(
      this.asks.create({
        category: dto.category,
        body,
        status: 'pending',
      }),
    );

    return {
      accepted: true,
      message:
        'A clinician will answer within 48 hours. It will appear in Resources with no link back to you.',
    };
  }
}

export function looksLikeIdentifier(text: string): boolean {
  return IDENTIFIER_PATTERNS.some((pattern) => pattern.test(text));
}
