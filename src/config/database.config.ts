import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { Product } from 'src/product/entities/product.entity';

export const databaseConfig: TypeOrmModuleOptions = {
  type: 'mysql',
  url: 'mysql://root:@localhost:3306/microservices',
  entities: [Product],
  synchronize: true,
  logging: true,
  charset: 'utf8mb4',
  timezone: 'Z',
};
