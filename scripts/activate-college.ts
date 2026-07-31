/**
 * Activate a registered college pilot and email set-password credentials.
 *
 * Usage:
 *   npm run activate-college -- --domain=democollege.edu
 *   npm run activate-college -- --id=<college-uuid>
 *
 * Prefer this over raw SQL so the credentials email is sent.
 */
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module';
import { CollegeAuthService } from '../src/college/college-auth.service';

function argValue(flag: string): string | undefined {
  const prefix = `${flag}=`;
  const hit = process.argv.find((a) => a.startsWith(prefix));
  if (hit) return hit.slice(prefix.length).trim();
  const idx = process.argv.indexOf(flag);
  if (idx >= 0 && process.argv[idx + 1]) return process.argv[idx + 1].trim();
  return undefined;
}

async function main() {
  const collegeId = argValue('--id');
  const emailDomain = argValue('--domain');

  if (!collegeId && !emailDomain) {
    console.error(
      'Usage: npm run activate-college -- --domain=college.edu\n   or: npm run activate-college -- --id=<uuid>',
    );
    process.exit(1);
  }

  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['log', 'error', 'warn'],
  });

  try {
    const collegeAuth = app.get(CollegeAuthService);
    const result = await collegeAuth.activateCollege({ collegeId, emailDomain });
    console.log('College activated:');
    console.log(`  id:    ${result.collegeId}`);
    console.log(`  name:  ${result.name}`);
    console.log(`  staff: ${result.staffEmail}`);
    console.log('Set-password email dispatched (or logged if Resend stub).');
  } finally {
    await app.close();
  }
}

main().catch((err) => {
  console.error('Activate failed:', err);
  process.exit(1);
});
