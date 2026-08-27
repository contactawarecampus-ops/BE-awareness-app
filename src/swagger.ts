import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

/**
 * Interactive OpenAPI docs for local/staging onboarding (e.g. new BE engineers).
 * Enabled when NODE_ENV !== production, or when SWAGGER_ENABLED=true.
 */
export function setupSwagger(app: INestApplication): void {
  const enabled =
    process.env.SWAGGER_ENABLED === 'true' ||
    process.env.NODE_ENV !== 'production';
  if (!enabled) {
    return;
  }

  const config = new DocumentBuilder()
    .setTitle('AwareCampus API')
    .setDescription(
      [
        'Backend for the AwareCampus student awareness platform.',
        '',
        '## Auth',
        '- **Student JWT** — `POST /api/auth/login` (or invite accept). Use `Authorization: Bearer <token>`.',
        '- **College staff JWT** — `POST /api/college/auth/login`. Same header shape; tokens are **not** interchangeable.',
        '',
        '## Base path',
        'All routes are under `/api`. Try them here at `/api/docs`.',
        '',
        '## Onboarding (Nilanchal & new BE engineers)',
        '1. Copy `.env.example` → `.env`, start Postgres, `npm run start:dev`.',
        '2. Open this UI, authorize with a demo student or staff token.',
        '3. Prefer the tagged groups: Auth → Student, or College → staff routes.',
      ].join('\n'),
    )
    .setVersion('1.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description:
          'Student access token from POST /api/auth/login (or invitation accept).',
      },
      'student-jwt',
    )
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description:
          'College staff access token from POST /api/college/auth/login.',
      },
      'college-jwt',
    )
    .addTag('health', 'Liveness / hello')
    .addTag('auth', 'Student registration, login, password reset')
    .addTag('student', 'Authenticated student learning + profile')
    .addTag('college', 'College pilot registration, staff console, invites')
    .addTag('contact', 'Public contact form')
    .addTag('public', 'Certificate + outcome-report verification (no auth)')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document, {
    customSiteTitle: 'AwareCampus API Docs',
    swaggerOptions: {
      persistAuthorization: true,
      docExpansion: 'list',
      tagsSorter: 'alpha',
      operationsSorter: 'alpha',
    },
  });
}
