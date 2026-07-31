import {
  Body,
  Controller,
  Get,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { CollegeAuthService } from './college-auth.service';
import { CollegeForgotPasswordDto } from './dto/college-forgot-password.dto';
import { CollegeLoginDto } from './dto/college-login.dto';
import { CollegeResetPasswordDto } from './dto/college-reset-password.dto';
import { RegisterCollegeDto } from './dto/register-college.dto';
import { CollegeJwtAuthGuard } from './guards/college-jwt-auth.guard';
import type { CollegeAuthUser } from './strategies/college-jwt.strategy';

@Controller('college')
export class CollegeController {
  constructor(private readonly collegeAuth: CollegeAuthService) {}

  /** Public — pilot registration (creates inactive college + staff contact) */
  @Post('register')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  register(@Body() dto: RegisterCollegeDto) {
    return this.collegeAuth.registerCollege(dto);
  }

  @Post('auth/login')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  login(@Body() dto: CollegeLoginDto) {
    return this.collegeAuth.login(dto);
  }

  @Post('auth/forgot-password')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  forgotPassword(@Body() dto: CollegeForgotPasswordDto) {
    return this.collegeAuth.forgotPassword(dto);
  }

  @Post('auth/reset-password')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  resetPassword(@Body() dto: CollegeResetPasswordDto) {
    return this.collegeAuth.resetPassword(dto);
  }

  @Get('auth/me')
  @UseGuards(CollegeJwtAuthGuard)
  me(@CurrentUser() user: CollegeAuthUser) {
    return this.collegeAuth.me(user.id);
  }
}
