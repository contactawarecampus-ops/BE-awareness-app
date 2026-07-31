import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { InjectRepository } from '@nestjs/typeorm';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Repository } from 'typeorm';
import { CollegeStaff } from '../../entities/college-staff.entity';

export type CollegeAuthUser = {
  id: string;
  email: string;
  collegeId: string;
  role: 'college_staff';
};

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
export class CollegeJwtStrategy extends PassportStrategy(
  Strategy,
  'college-jwt',
) {
  constructor(
    config: ConfigService,
    @InjectRepository(CollegeStaff)
    private readonly staff: Repository<CollegeStaff>,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: resolveJwtSecret(config),
      algorithms: ['HS256'],
    });
  }

  async validate(payload: JwtPayload): Promise<CollegeAuthUser> {
    if (!payload?.sub || typeof payload.sub !== 'string') {
      throw new UnauthorizedException('Invalid token');
    }
    if (payload.role !== 'college_staff') {
      throw new UnauthorizedException('Invalid token');
    }

    const staffMember = await this.staff.findOne({
      where: { id: payload.sub },
      relations: ['college'],
    });

    if (!staffMember?.college?.active) {
      throw new UnauthorizedException('Invalid token');
    }

    return {
      id: staffMember.id,
      email: staffMember.email,
      collegeId: staffMember.collegeId,
      role: 'college_staff',
    };
  }
}
