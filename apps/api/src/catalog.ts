import { BadRequestException, Controller, Get, Inject, Module, OnModuleDestroy, Query } from '@nestjs/common';
import { Pool } from 'pg';

type CatalogQuery = Record<string, unknown>;

type Variant = {
  id: string;
  size: string;
  color: string;
  priceCents: number;
  stock: number;
};

type Product = {
  id: string;
  name: { en: string; es: string };
  description: { en: string; es: string };
  category: string;
  imageUrl: string | null;
  variants: Variant[];
};

function optionalText(value: unknown, name: string): string | undefined {
  if (value === undefined || value === '') return undefined;
  if (typeof value !== 'string' || value.length > 100) {
    throw new BadRequestException(`${name} must be a string of at most 100 characters`);
  }
  return value.trim() || undefined;
}

function optionalPrice(value: unknown, name: string): number | undefined {
  if (value === undefined || value === '') return undefined;
  if (typeof value !== 'string' || !/^\d+$/.test(value)) {
    throw new BadRequestException(`${name} must be a non-negative integer in cents`);
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed > 2147483647) {
    throw new BadRequestException(`${name} is too large`);
  }
  return parsed;
}

class CatalogDatabase implements OnModuleDestroy {
  readonly pool: Pool;

  constructor() {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error('DATABASE_URL is required');
    this.pool = new Pool({ connectionString });
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }
}

@Controller('products')
class CatalogController {
  constructor(@Inject(CatalogDatabase) private readonly database: CatalogDatabase) {}

  @Get()
  async list(@Query() query: CatalogQuery): Promise<Product[]> {
    const search = optionalText(query.search, 'search');
    const category = optionalText(query.category, 'category');
    const size = optionalText(query.size, 'size');
    const color = optionalText(query.color, 'color');
    const minPrice = optionalPrice(query.minPrice, 'minPrice');
    const maxPrice = optionalPrice(query.maxPrice, 'maxPrice');
    if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
      throw new BadRequestException('minPrice must not exceed maxPrice');
    }

    const result = await this.database.pool.query<Product>(
      `SELECT p.id,
         json_build_object('en', p.name_en, 'es', p.name_es) AS name,
         json_build_object('en', p.description_en, 'es', p.description_es) AS description,
         p.category,
         CASE WHEN p.image_key IS NULL THEN NULL ELSE '/images/' || p.image_key END AS "imageUrl",
         (SELECT json_agg(json_build_object(
           'id', v.id, 'size', v.size, 'color', v.color,
           'priceCents', v.price_cents, 'stock', v.stock
         ) ORDER BY v.id) FROM product_variants v
           WHERE v.product_id = p.id
             AND ($3::text IS NULL OR v.size = $3)
             AND ($4::text IS NULL OR v.color = $4)
             AND ($5::integer IS NULL OR v.price_cents >= $5)
             AND ($6::integer IS NULL OR v.price_cents <= $6)) AS variants
       FROM products p
       WHERE p.active
         AND ($1::text IS NULL OR position(lower($1) in lower(p.name_en)) > 0
              OR position(lower($1) in lower(p.name_es)) > 0)
         AND ($2::text IS NULL OR p.category = $2)
         AND EXISTS (
           SELECT 1 FROM product_variants v WHERE v.product_id = p.id
             AND ($3::text IS NULL OR v.size = $3)
             AND ($4::text IS NULL OR v.color = $4)
             AND ($5::integer IS NULL OR v.price_cents >= $5)
             AND ($6::integer IS NULL OR v.price_cents <= $6)
         )
       ORDER BY p.id`,
      [search ?? null, category ?? null, size ?? null, color ?? null, minPrice ?? null, maxPrice ?? null],
    );
    return result.rows;
  }
}

@Module({ controllers: [CatalogController], providers: [CatalogDatabase] })
export class CatalogModule {}
