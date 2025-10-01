import { Test, TestingModule } from '@nestjs/testing';
import { ProductService } from './product.service';
import { Repository } from 'typeorm';
import { Product } from './entities/product.entity';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { RabbitMQService } from '../rabbitmq/rabbitmq.service';
import { NotFoundException } from '@nestjs/common';

describe('ProductService', () => {
  let service: ProductService;
  let repo: jest.Mocked<Repository<Product>>;
  let cache: { get: jest.Mock; set: jest.Mock; del: jest.Mock };
  let rabbit: { publishProductCreated: jest.Mock };

  // setup
  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductService,
        {
          provide: 'ProductRepository',
          useValue: {
            create: jest.fn(),
            save: jest.fn(),
            findOne: jest.fn(),
            createQueryBuilder: jest.fn().mockReturnValue({
              update: jest.fn().mockReturnThis(),
              set: jest.fn().mockReturnThis(),
              where: jest.fn().mockReturnThis(),
              execute: jest.fn(),
            }),
          },
        },
        {
          provide: CACHE_MANAGER,
          useValue: {
            get: jest.fn(),
            set: jest.fn(),
            del: jest.fn(),
          },
        },
        {
          provide: RabbitMQService,
          useValue: {
            publishProductCreated: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<ProductService>(ProductService);
    repo = module.get('ProductRepository');
    cache = module.get(CACHE_MANAGER);
    rabbit = module.get(RabbitMQService);
  });

  // pastikan service ada
  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // buat product
  describe('create', () => {
    it('should create a product and publish event', async () => {
      const dto = { id: 'prod-1', name: 'Test', price: 100, qty: 10 };
      const created = { ...dto } as Product;

      repo.create.mockReturnValue(created);
      repo.save.mockResolvedValue(created);
      rabbit.publishProductCreated.mockResolvedValue(undefined);

      const result = await service.create(dto as any);

      expect(repo.create).toHaveBeenCalledWith(dto);
      expect(repo.save).toHaveBeenCalledWith(created);
      expect(rabbit.publishProductCreated).toHaveBeenCalledWith(created);
      expect(result).toEqual(created);
    });
  });

  // cari berdasarkan id
  describe('findOne', () => {
    it('should return cached product if available', async () => {
      const cached = { id: 'prod-1', name: 'Cached' } as Product;
      cache.get.mockResolvedValue(cached);

      const result = await service.findOne('prod-1');
      expect(result).toEqual(cached);
      expect(repo.findOne).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException if product not found', async () => {
      cache.get.mockResolvedValue(null);
      repo.findOne.mockResolvedValue(null);

      await expect(service.findOne('prod-1')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should get product from db and cache it', async () => {
      const dbProduct = { id: 'prod-2', name: 'DB Product' } as Product;
      cache.get.mockResolvedValue(null);
      repo.findOne.mockResolvedValue(dbProduct);

      const result = await service.findOne('prod-2');

      expect(result).toEqual(dbProduct);
      expect(cache.set).toHaveBeenCalledWith(
        'product:prod-2',
        dbProduct,
        300000,
      );
    });
  });

  // kurangi quantiti
  describe('reduceQuantity', () => {
    it('should update quantity and invalidate cache', async () => {
      cache.del.mockResolvedValue(undefined);

      const updateQueryBuilderMock = {
        update: jest.fn().mockReturnThis(),
        set: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        execute: jest.fn(),
      };

      repo.createQueryBuilder = jest
        .fn()
        .mockReturnValue(updateQueryBuilderMock as any);

      await service.reduceQuantity('prod-1', 5);

      expect(updateQueryBuilderMock.update).toHaveBeenCalled();
      expect(updateQueryBuilderMock.set).toHaveBeenCalled();
      expect(updateQueryBuilderMock.where).toHaveBeenCalledWith(
        'id = :id AND qty >= :quantity',
        { id: 'prod-1', quantity: 5 },
      );
      expect(updateQueryBuilderMock.execute).toHaveBeenCalled();
      expect(cache.del).toHaveBeenCalledWith('product:prod-1');
    });
  });
});
