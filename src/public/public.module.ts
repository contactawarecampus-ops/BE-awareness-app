import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Certificate } from '../entities/certificate.entity';
import { Course } from '../entities/course.entity';
import { Student } from '../entities/student.entity';
import { PublicCertificatesController } from './public-certificates.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Certificate, Student, Course])],
  controllers: [PublicCertificatesController],
})
export class PublicModule {}
