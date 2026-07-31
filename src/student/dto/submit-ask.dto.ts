import { IsIn, IsString, MaxLength, MinLength } from 'class-validator';
import { ASK_CATEGORIES } from '../../seed/resources-faq.data';

export class SubmitAskDto {
  @IsString()
  @MinLength(12)
  @MaxLength(2000)
  question: string;

  @IsString()
  @IsIn([...ASK_CATEGORIES])
  category: (typeof ASK_CATEGORIES)[number];
}
