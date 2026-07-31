import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';

@Injectable()
export class AppService {
  constructor(private readonly dataSource: DataSource) {}

  getHello(): { message: string } {
    return { message: 'AwareCampus API is running' };
  }

  async getHealth() {
    let database: 'up' | 'down' = 'down';

    try {
      await this.dataSource.query('SELECT 1');
      database = 'up';
    } catch {
      database = 'down';
    }

    return {
      status: 'ok',
      service: 'awarecampus-api',
      database,
      timestamp: new Date().toISOString(),
    };
  }
}
