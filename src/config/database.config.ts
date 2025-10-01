// database.config.ts
import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { Product } from 'src/product/entities/product.entity';

console.log('URL DATABASE :');
console.log(process.env.DATABASE_URL);

// database.config.ts
export const databaseConfig: TypeOrmModuleOptions = {
  type: 'mysql',
  url:
    process.env.DATABASE_URL ||
    `mysql://user:password@localhost:3306/microservices`,
  entities: [Product],
  synchronize: false, // SET FALSE - gunakan migrations instead
  logging: true,
  charset: 'utf8mb4',
  timezone: 'Z',
  retryAttempts: 10,
  retryDelay: 3000,
  // Tambahkan ini untuk handle timestamp issues
  extra: {
    charset: 'utf8mb4_unicode_ci',
  },
};
