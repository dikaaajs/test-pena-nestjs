import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import * as amqp from 'amqplib';

@Injectable()
export class RabbitMQService implements OnModuleInit, OnModuleDestroy {
  private connection: amqp.Connection;
  private channel: amqp.Channel;

  async onModuleInit() {
    this.connection = await amqp.connect(
      process.env.RABBITMQ_URL || 'amqp://localhost',
    );
    this.channel = await this.connection.createChannel();

    // Set up listener for order.created events
    await this.setupOrderCreatedListener();
  }

  async onModuleDestroy() {
    await this.channel.close();
    await this.connection.close();
  }

  async publish(exchange: string, message: any) {
    await this.channel.assertExchange(exchange, 'fanout', { durable: false });
    this.channel.publish(exchange, '', Buffer.from(JSON.stringify(message)));
  }

  private async setupOrderCreatedListener() {
    const queue = await this.channel.assertQueue('', { exclusive: true });
    await this.channel.bindQueue(queue.queue, 'order.created', '');

    this.channel.consume(queue.queue, async (msg) => {
      if (msg !== null) {
        const content = JSON.parse(msg.content.toString());
        console.log('Received order.created event:', content);
        // Here you would process the order creation
        this.channel.ack(msg);
      }
    });
  }
}
