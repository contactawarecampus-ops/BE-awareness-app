import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class CollegeJwtAuthGuard extends AuthGuard('college-jwt') {}
