import 'reflect-metadata';
import { Controller, Get, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { MAX_IMAGE_BYTES } from './product-images/image-validation';
import { CatalogModule } from './catalog';
import { AdminModule } from './admin';
import { AdminProductsModule } from './admin-products/admin-products.module';
import { rateLimit } from 'express-rate-limit';

@Controller('health')
class HealthController {
  @Get()
  check(): { status: string } {
    return { status: 'ok' };
  }
}

@Module({ imports: [CatalogModule, AdminModule, AdminProductsModule], controllers: [HealthController] })
class AppModule {}

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.useBodyParser('raw', { type: 'image/*', limit: MAX_IMAGE_BYTES });
  app.use('/api/admin/login', rateLimit({ windowMs: 15 * 60 * 1000, limit: Number(process.env.LOGIN_RATE_LIMIT ?? 10), standardHeaders: 'draft-7', legacyHeaders: false }));
  app.setGlobalPrefix('api');
  app.enableShutdownHooks();
  await app.listen(3000, '0.0.0.0');
}

void bootstrap();
