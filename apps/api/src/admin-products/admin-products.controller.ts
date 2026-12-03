import { Body, Controller, Delete, HttpCode, Inject, Param, Patch, Post, Put, Req, UnsupportedMediaTypeException, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { AdminSessionGuard } from './admin-session.guard';
import { AdminProductsService } from './admin-products.service';

@Controller('admin/products')
@UseGuards(AdminSessionGuard)
export class AdminProductsController {
  constructor(@Inject(AdminProductsService) private readonly products: AdminProductsService) {}

  @Post()
  async create(@Body() body: unknown, @Req() request: Request): Promise<{ id: string }> {
    if (!request.is('application/json')) throw new UnsupportedMediaTypeException('JSON is required');
    return this.products.create(body);
  }

  @Post(':productId/variants')
  async addVariant(
    @Param('productId') productId: string,
    @Body() body: unknown,
    @Req() request: Request,
  ): Promise<{ id: string }> {
    if (!request.is('application/json')) throw new UnsupportedMediaTypeException('JSON is required');
    return this.products.addVariant(productId, body);
  }

  @Patch(':productId/variants/:variantId')
  async updateVariant(
    @Param('productId') productId: string,
    @Param('variantId') variantId: string,
    @Body() body: unknown,
    @Req() request: Request,
  ): Promise<void> {
    if (!request.is('application/json')) throw new UnsupportedMediaTypeException('JSON is required');
    await this.products.updateVariant(productId, variantId, body);
  }

  @Put(':productId/image')
  async setImage(@Param('productId') productId: string, @Req() request: Request): Promise<void> {
    await this.products.setImage(productId, request.headers['content-type'], request.body);
  }

  @Delete(':productId')
  @HttpCode(204)
  async remove(@Param('productId') productId: string): Promise<void> {
    await this.products.remove(productId);
  }
}
