import {
  Injectable,
  OnModuleInit,
  OnModuleDestroy,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { Connection, Channel, connect } from 'amqplib';
import { ProductService } from 'src/product/product.service';

@Injectable()
export class RabbitMQService implements OnModuleInit, OnModuleDestroy {
  private connection: any;
  private channel: Channel;

  constructor(
    @Inject(forwardRef(() => ProductService))
    private productService: ProductService,
  ) {}

  async onModuleInit() {
    this.connection = await connect(
      process.env.RABBITMQ_URL || 'amqp://guest:guest@localhost:5672/',
    );
    this.channel = await this.connection.createChannel();

    await this.setupOrderCreatedListener();
  }

  async onModuleDestroy() {
    await this.channel?.close();
    await this.connection?.close();
  }

  async publishProductCreated(message: any) {
    const exchange = 'product';
    const routingKey = 'product.created';
    await this.channel.assertExchange(exchange, 'topic', { durable: true });
    this.channel.publish(
      exchange,
      routingKey,
      Buffer.from(JSON.stringify(message)),
    );
  }

  private async setupOrderCreatedListener() {
    const exchange = 'order';
    const routingKey = 'order.created';
    await this.channel.assertExchange(exchange, 'topic', { durable: true });

    const queue = await this.channel.assertQueue('', { exclusive: true });
    await this.channel.bindQueue(queue.queue, exchange, routingKey);

    this.channel.consume(queue.queue, async (msg) => {
      if (msg !== null) {
        let content: any;
        try {
          content = JSON.parse(msg.content.toString());
        } catch (err) {
          console.warn('Payload bukan JSON:', msg.content.toString());
          return this.channel.ack(msg);
        }

        console.log('📩 Received order.created event:', content);

        // 🔥 Panggil reduceQuantity dari ProductService
        if (content.productId && content.quantity) {
          await this.productService.reduceQuantity(
            content.productId,
            content.quantity,
          );
          console.log(
            `Reduced qty for product ${content.productId} by ${content.quantity}`,
          );
        }

        this.channel.ack(msg);
      }
    });
  }
}
