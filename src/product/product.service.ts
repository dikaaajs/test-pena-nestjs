import {
  Injectable,
  Inject,
  forwardRef,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { Cache } from 'cache-manager';
import { Product } from './entities/product.entity';
import { CreateProductDto } from './dto/create-product-dto';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { RabbitMQService } from '../rabbitmq/rabbitmq.service';

@Injectable()
export class ProductService {
  constructor(
    @InjectRepository(Product)
    private productRepository: Repository<Product>,
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
    @Inject(forwardRef(() => RabbitMQService))
    private rabbitMQService: RabbitMQService,
  ) {}

  async create(createProductDto: CreateProductDto): Promise<Product> {
    const product = this.productRepository.create(createProductDto);
    const savedProduct = await this.productRepository.save(product);

    // Emit event ke RabbitMQ
    await this.rabbitMQService.publishProductCreated(savedProduct);

    return savedProduct;
  }

  async findOne(id: string): Promise<Product> {
    // Check cache first
    const cachedProduct = await this.cacheManager.get<Product>(`product:${id}`);
    if (cachedProduct) return cachedProduct;

    // Database
    const product = await this.productRepository.findOne({ where: { id } });

    if (!product) {
      throw new NotFoundException(`Product with id ${id} not found`);
    }

    // Cache
    await this.cacheManager.set(`product:${id}`, product, 300000);
    return product;
  }

  async reduceQuantity(productId: string, quantity: number): Promise<void> {
    await this.productRepository
      .createQueryBuilder()
      .update(Product)
      .set({
        qty: () => `qty - ${quantity}`,
      })
      .where('id = :id AND qty >= :quantity', {
        id: productId,
        quantity,
      })
      .execute();

    // Invalidate cache
    await this.cacheManager.del(`product:${productId}`);
  }
}
