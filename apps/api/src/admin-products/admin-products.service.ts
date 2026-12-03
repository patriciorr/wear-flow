import { randomUUID } from 'node:crypto';
import { BadRequestException, ConflictException, Inject, Logger, NotFoundException, UnsupportedMediaTypeException, Injectable } from '@nestjs/common';
import { ImageStorage } from '../product-images/image-storage';
import { imageFormat, MAX_IMAGE_BYTES } from '../product-images/image-validation';
import { AdminProductsRepository, DuplicateVariantError, type NewProduct, type NewVariant, type VariantChanges } from './admin-products.repository';

function record(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new BadRequestException('Expected an object');
  }
  return value as Record<string, unknown>;
}

function text(value: unknown, field: string, maxLength: number): string {
  if (typeof value !== 'string' || value.trim().length === 0 || value.trim().length > maxLength) {
    throw new BadRequestException(`${field} must be a non-empty string of at most ${maxLength} characters`);
  }
  return value.trim();
}

function choice(value: unknown, field: string, allowed: readonly string[]): string {
  const result = text(value, field, 50);
  if (!allowed.includes(result)) throw new BadRequestException(`Invalid ${field}`);
  return result;
}

function quantity(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 2147483647) {
    throw new BadRequestException(`${field} must be a non-negative integer`);
  }
  return value;
}

function newVariant(input: unknown): NewVariant {
  const variant = record(input);
  return {
    size: choice(variant.size, 'size', ['S', 'M', 'L', 'one-size']),
    color: choice(variant.color, 'color', ['black', 'white', 'beige']),
    priceCents: quantity(variant.priceCents, 'priceCents'),
    stock: quantity(variant.stock, 'stock'),
  };
}

@Injectable()
export class AdminProductsService {
  private readonly logger = new Logger(AdminProductsService.name);

  constructor(
    @Inject(AdminProductsRepository) private readonly products: AdminProductsRepository,
    @Inject(ImageStorage) private readonly images: ImageStorage,
  ) {}

  async create(input: unknown): Promise<{ id: string }> {
    const body = record(input);
    const name = record(body.name);
    const description = record(body.description);
    const product: NewProduct = {
      name: { en: text(name.en, 'name.en', 100), es: text(name.es, 'name.es', 100) },
      description: { en: text(description.en, 'description.en', 2000), es: text(description.es, 'description.es', 2000) },
      category: choice(body.category, 'category', ['tops', 'bottoms', 'accessories']),
      variant: newVariant(body.variant),
    };
    return { id: await this.products.create(product) };
  }

  async addVariant(productId: string, input: unknown): Promise<{ id: string }> {
    const variant = newVariant(input);
    try {
      const id = await this.products.addVariant(productId, variant);
      if (!id) throw new NotFoundException('Product not found');
      return { id };
    } catch (error) {
      if (error instanceof DuplicateVariantError) throw new ConflictException('This size and color already exist');
      throw error;
    }
  }

  async updateVariant(productId: string, variantId: string, input: unknown): Promise<void> {
    const body = record(input);
    const changes: VariantChanges = {};
    if (body.priceCents !== undefined) changes.priceCents = quantity(body.priceCents, 'priceCents');
    if (body.stock !== undefined) changes.stock = quantity(body.stock, 'stock');
    if (Object.keys(changes).length === 0) throw new BadRequestException('Provide priceCents or stock');
    if (!(await this.products.updateVariant(productId, variantId, changes))) {
      throw new NotFoundException('Variant not found');
    }
  }

  async setImage(productId: string, contentType: string | undefined, body: unknown): Promise<void> {
    const format = imageFormat(contentType);
    if (!format) throw new UnsupportedMediaTypeException('Use a PNG, JPEG or WebP image');
    if (!Buffer.isBuffer(body) || body.length === 0 || body.length > MAX_IMAGE_BYTES || !format.matches(body)) {
      throw new BadRequestException('The file is not a valid image');
    }
    const key = `products/${productId}/${randomUUID()}.${format.extension}`;
    await this.images.put(key, body, format.type);
    let result;
    try {
      result = await this.products.setImageKey(productId, key);
    } catch (error) {
      await this.discard(key);
      throw error;
    }
    if (!result) {
      await this.discard(key);
      throw new NotFoundException('Product not found');
    }
    if (result.previous) await this.discard(result.previous);
  }

  private async discard(key: string): Promise<void> {
    try {
      await this.images.delete(key);
    } catch (error) {
      this.logger.warn(`Could not delete image ${key}: ${String(error)}`);
    }
  }

  async remove(productId: string): Promise<void> {
    if (!(await this.products.deactivate(productId))) throw new NotFoundException('Product not found');
  }
}
