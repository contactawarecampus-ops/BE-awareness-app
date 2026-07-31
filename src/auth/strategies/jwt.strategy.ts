import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { InjectRepository } from '@nestjs/typeorm';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Repository } from 'typeorm';
import { AuthUser } from '../../common/decorators/current-user.decorator';
import { Student } from '../../entities/student.entity';

type JwtPayload = {
  sub?: string;
  role?: string;
};

const WEAK_SECRETS = new Set([
  'dev-secret-change-me',
  'change-me-in-production',
  'dev-awarecampus-jwt-secret-change-me',
]);

function resolveJwtSecret(config: ConfigService): string {
  const secret = config.get<string>('JWT_SECRET') ?? '';
  const isProd = process.env.NODE_ENV === 'production';

  if (isProd) {
    if (!secret || secret.length < 32 || WEAK_SECRETS.has(secret)) {
      throw new Error(
        'JWT_SECRET must be a strong unique value (32+ chars) in production',
      );
    }
    return secret;
  }

  if (!secret || WEAK_SECRETS.has(secret)) {
    return 'dev-only-local-secret-min-32-chars!!';
  }

  return secret;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    @InjectRepository(Student)
    private readonly students: Repository<Student>,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: resolveJwtSecret(config),
      algorithms: ['HS256'],
    });
  }

  async validate(payload: JwtPayload): Promise<AuthUser> {
    if (!payload?.sub || typeof payload.sub !== 'string') {
      throw new UnauthorizedException('Invalid token');
    }
    if (payload.role === 'college_staff') {
      throw new UnauthorizedException('Invalid token');
    }

    const student = await this.students.findOne({
      where: { id: payload.sub },
      select: ['id', 'email', 'collegeId'],
    });

    if (!student) {
      throw new UnauthorizedException('Invalid token');
    }

    return {
      id: student.id,
      email: student.email,
      collegeId: student.collegeId,
    };
  }
}
