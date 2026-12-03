import { Module } from '@nestjs/common';
import { AdminModule } from '../admin';
import { AdminProductsController } from './admin-products.controller';
import { AdminSessionGuard } from './admin-session.guard';
import { AdminProductsService } from './admin-products.service';
import { AdminProductsRepository } from './admin-products.repository';
import { ImageStorage } from '../product-images/image-storage';
import { S3ImageStorage } from '../product-images/s3-image-storage';

@Module({
  imports: [AdminModule],
  controllers: [AdminProductsController],
  providers: [AdminSessionGuard, AdminProductsService, AdminProductsRepository, { provide: ImageStorage, useClass: S3ImageStorage }],
})
export class AdminProductsModule {}
