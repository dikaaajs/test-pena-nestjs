# Microservices Project - NestJS & Go

Sebuah implementasi microservices hybrid yang menggabungkan NestJS (Product Service) dan Go (Order Service) dengan database MySQL, RabbitMQ sebagai message broker, dan Redis untuk caching.

## 🏗 Struktur Project

```
project-root/
├── infrastructure/
│   └──  init-db.sql
├── product-service/          (NestJS - https://github.com/dikaaajs/test-pena-nestjs)
├── order-service/            (Go - https://github.com/dikaaajs/test-pena-go)
└── docker-compose.yml
└── README.md
```
docker-compose.yml
```
version: "3.8"

services:
  mysql:
    image: mysql:8.0
    container_name: db
    environment:
      MYSQL_DATABASE: microservices
      MYSQL_USER: user
      MYSQL_PASSWORD: password
      MYSQL_ROOT_PASSWORD: root
      MYSQL_SQL_MODE: "NO_ENGINE_SUBSTITUTION"
    ports:
      - "3306:3306"
    volumes:
      - mysql_data:/var/lib/mysql
      - ./infrastructure/init-db.sql:/docker-entrypoint-initdb.d/init-db.sql
    command:
      - --default-authentication-plugin=mysql_native_password
      - --skip-ssl
      - --bind-address=0.0.0.0
      - --sql-mode=NO_ENGINE_SUBSTITUTION
      - --explicit_defaults_for_timestamp=ON
    networks:
      - microservices-network
    healthcheck:
      test:
        ["CMD", "mysqladmin", "ping", "-h", "localhost", "-u", "root", "-proot"]
      timeout: 20s
      retries: 10
      interval: 10s
      start_period: 40s
    restart: unless-stopped

  rabbitmq:
    image: rabbitmq:3-management
    container_name: rabbitmq
    ports:
      - "5672:5672" # koneksi AMQP
      - "15672:15672" # dashboard http://localhost:15672 (user: guest / pass: guest)
    networks:
      - microservices-network
    restart: unless-stopped

  redis:
    container_name: redis
    image: redis:7-alpine
    ports:
      - "6379:6379"
    networks:
      - microservices-network

  product-service:
    build:
      context: ./product-service
      dockerfile: Dockerfile
    container_name: microservices-product
    ports:
      - "3001:3001"
    environment:
      - DATABASE_HOST=mysql
      - DATABASE_PORT=3306
      - DATABASE_USER=user
      - DATABASE_PASSWORD=password
      - DATABASE_NAME=microservices
      - NODE_ENV=development
      # TypeORM
      - TYPEORM_CONNECTION=mysql
      - TYPEORM_LOGGING=true
      - TYPEORM_SYNCHRONIZE=true
      - DATABASE_URL=mysql://user:password@mysql:3306/microservices
      # RabbitMQ
      - RABBITMQ_URL=amqp://guest:guest@rabbitmq:5672
      # Redis
      - REDIS_URL=redis:redis:6379
    networks:
      - microservices-network
    depends_on:
      mysql:
        condition: service_healthy
      rabbitmq:
        condition: service_started
      redis:
        condition: service_started
    healthcheck:
      test: ["CMD", "curl", "-f"]
      timeout: 10s
      interval: 30s
      retries: 5
      start_period: 60s
    restart: unless-stopped

  order-service:
    build: ./order-service
    container_name: order-service
    ports:
      - "8080:8080"
    environment:
      - DATABASE_URL=user:password@tcp(mysql:3306)/microservices?parseTime=true
      - REDIS_URL=redis:redis:6379
      - RABBITMQ_URL=amqp://guest:guest@rabbitmq:5672
      - PRODUCT_SERVICE_URL=http://product-service:3001/api
    depends_on:
      mysql:
        condition: service_healthy
        restart: true
      rabbitmq:
        condition: service_started
        restart: true
      product-service:
        condition: service_started
    networks:
      - microservices-network

volumes:
  mysql_data:

networks:
  microservices-network:
    driver: bridge

```
init-db.sql
```
-- Create database if not exists
CREATE DATABASE IF NOT EXISTS microservices;

USE microservices;

-- Create products table
CREATE TABLE IF NOT EXISTS products (
    id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
    name VARCHAR(255) NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    qty INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Create orders table
CREATE TABLE IF NOT EXISTS orders (
    id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
    product_id VARCHAR(36) NOT NULL,
    total_price DECIMAL(10,2) NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_product_id (product_id),
    INDEX idx_status (status)
) ENGINE=InnoDB;

-- Insert sample data
INSERT IGNORE INTO products (id, name, price, qty) VALUES 
('prod-1', 'Laptop Gaming', 1500.00, 100),
('prod-2', 'Smartphone', 800.00, 200),
('prod-3', 'Tablet', 500.00, 150);

-- Create user and grant privileges
CREATE USER IF NOT EXISTS 'user'@'%' IDENTIFIED BY 'password';
GRANT ALL PRIVILEGES ON microservices.* TO 'user'@'%';
FLUSH PRIVILEGES;
```

## 📋 Prerequisites

- Docker & Docker Compose
- Git (untuk clone repositories)

## 🚀 Services

### Core Services
- **Product Service** (NestJS) - `:3001` - Service untuk manajemen produk
- **Order Service** (Go) - `:8080` - Service untuk manajemen pesanan

### Supporting Services
- **MySQL** (`:3306`) - Database utama dengan inisialisasi otomatis
- **RabbitMQ** (`:5672`, `:15672`) - Message broker dengan management UI
- **Redis** (`:6379`) - Caching layer

## 🔧 Setup dan Instalasi

### 1. Clone Repositories

```bash
# Clone product-service (NestJS)
git clone https://github.com/dikaaajs/test-pena-nestjs.git product-service

# Clone order-service (Go)
git clone https://github.com/dikaaajs/test-pena-go.git order-service
```

### 2. Build dan Jalankan dengan Docker Compose

```bash
# Build dan jalankan semua services
docker-compose build
docker-compose up -d

# Atau jalankan tanpa detach mode untuk melihat logs
docker-compose up
```

### 3. Verifikasi Services

```bash
# Cek status semua container
docker-compose ps

# Lihat logs specific service
docker-compose logs product-service
docker-compose logs order-service

# Monitor semua logs
docker-compose logs -f
```

## 🌐 Akses Services

Setelah semua services berjalan, Anda dapat mengakses:

| Service | URL | Port | Keterangan |
|---------|-----|------|------------|
| **Product Service** (NestJS) | `http://localhost:3001` | 3001 | API Product |
| **Order Service** (Go) | `http://localhost:8080` | 8080 | API Order |
| **RabbitMQ Management** | `http://localhost:15672` | 15672 | UI Management (guest/guest) |
| **MySQL** | `localhost:3306` | 3306 | Database |
| **Redis** | `localhost:6379` | 6379 | Cache |

## 🗄 Database Schema

Database akan terinisialisasi otomatis dengan tabel-tabel berikut:

### Tabel `products`
```sql
- id (UUID PRIMARY KEY)
- name (VARCHAR)
- price (DECIMAL)
- qty (INT)
- created_at (TIMESTAMP)
- updated_at (TIMESTAMP)
```

### Tabel `orders`
```sql
- id (UUID PRIMARY KEY)
- product_id (VARCHAR, FOREIGN KEY)
- total_price (DECIMAL)
- status (VARCHAR)
- created_at (TIMESTAMP)
- updated_at (TIMESTAMP)
```

### Sample Data
Terdapat data sample produk:
- Laptop Gaming (Rp 15,000,000)
- Smartphone (Rp 8,000,000)
- Tablet (Rp 5,000,000)

## 🔌 API Endpoints

### Product Service (NestJS)
```
GET    /api/products          # Get all products
GET    /api/products/:id      # Get product by ID
POST   /api/products          # Create new product
PUT    /api/products/:id      # Update product
DELETE /api/products/:id      # Delete product
```

### Order Service (Go)
```
GET    /orders               # Get all orders
GET    /orders/:id           # Get order by ID
POST   /orders               # Create new order
PUT    /orders/:id           # Update order status
```

## 🔄 Inter-service Communication

- **Order Service** → **Product Service**: Melalui HTTP call ke `PRODUCT_SERVICE_URL`
- **Message Queue**: Menggunakan RabbitMQ untuk async communication
- **Caching**: Redis untuk improve performance

## 🛠 Development

### Menjalankan Secara Lokal (Development)

```bash
# Product Service (NestJS)
cd product-service
npm install
npm run start:dev

# Order Service (Go)
cd order-service
go run main.go
```

### Environment Variables

**Product Service (NestJS):**
```env
DATABASE_HOST=mysql
DATABASE_PORT=3306
DATABASE_USER=user
DATABASE_PASSWORD=password
DATABASE_NAME=microservices
RABBITMQ_URL=amqp://guest:guest@rabbitmq:5672
REDIS_URL=redis:6379
```

**Order Service (Go):**
```env
DATABASE_URL=user:password@tcp(mysql:3306)/microservices?parseTime=true
REDIS_URL=redis:6379
RABBITMQ_URL=amqp://guest:guest@rabbitmq:5672
PRODUCT_SERVICE_URL=http://product-service:3001/api
```

## 🐛 Troubleshooting

### Jika ada masalah koneksi:
```bash
# Restart services
docker-compose restart

# Rebuild dari awal
docker-compose down
docker-compose build --no-cache
docker-compose up

# Cek network
docker network ls
docker-compose network inspect
```

### Health Check Issues:
```bash
# Cek health status
docker-compose ps

# Force restart specific service
docker-compose restart product-service
```

## 📝 Catatan

1. **Database Initialization**: File `init-db.sql` akan dieksekusi otomatis saat MySQL container pertama kali dijalankan
2. **Service Dependencies**: Order Service menunggu Product Service ready sebelum start
3. **Health Checks**: Semua services memiliki health check untuk reliability
4. **Data Persistence**: MySQL data disimpan dalam Docker volume `mysql_data`

## 📞 Support

Untuk issues atau pertanyaan:
- Product Service (NestJS): [GitHub Repository](https://github.com/dikaaajs/test-pena-nestjs)
- Order Service (Go): [GitHub Repository](https://github.com/dikaaajs/test-pena-go)
