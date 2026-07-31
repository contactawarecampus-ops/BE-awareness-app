/**
 * One-shot seed runner — creates schema (if DB_SYNC) and upserts catalogue/quiz data.
 * Usage: npm run seed
 */
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module';
import { SeedService } from '../src/seed/seed.service';

async function main() {
  console.log('Starting AwareCampus seed…');
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['log', 'error', 'warn'],
  });
  try {
    const seed = app.get(SeedService);
    await seed.seed();
    console.log('Seed finished successfully.');
  } finally {
    await app.close();
  }
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
