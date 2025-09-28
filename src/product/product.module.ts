import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProductService } from './product.service';
import { ProductController } from './product.controller';
import { Product } from './entities/product.entity';
import { RabbitMQModule } from 'src/rabbitmq/rabbitqm.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Product]),
    forwardRef(() => RabbitMQModule),
  ],
  controllers: [ProductController],
  providers: [ProductService],
  exports: [ProductService],
})
export class ProductModule {}
