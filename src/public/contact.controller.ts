import { Body, Controller, Logger, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { MailService } from '../auth/mail.service';
import { sanitizePlainText } from '../common/security/sanitize';
import { ContactMessageDto } from './dto/contact-message.dto';

@Controller('contact')
export class ContactController {
  private readonly logger = new Logger(ContactController.name);

  constructor(private readonly mail: MailService) {}

  @Post()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async submit(@Body() dto: ContactMessageDto) {
    const name = sanitizePlainText(dto.name).slice(0, 120);
    const email = sanitizePlainText(dto.email).toLowerCase().slice(0, 254);
    const college = dto.college
      ? sanitizePlainText(dto.college).slice(0, 160)
      : undefined;
    const message = sanitizePlainText(dto.message).slice(0, 2000);

    await this.mail.sendContactMessage({ name, email, college, message });
    this.logger.log(`Contact form submitted from ${email}`);
    return {
      message: 'Thanks. We received your message and will reply soon.',
      sent: true as const,
    };
  }
}
