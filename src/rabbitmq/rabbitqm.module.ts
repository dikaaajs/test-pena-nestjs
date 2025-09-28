import { Module, forwardRef } from '@nestjs/common';
import { RabbitMQService } from './rabbitmq.service';
import { ProductModule } from 'src/product/product.module';

@Module({
  imports: [forwardRef(() => ProductModule)], // <- forwardRef
  providers: [RabbitMQService],
  exports: [RabbitMQService],
})
export class RabbitMQModule {}
