import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';

export type NewProduct = {
  name: { en: string; es: string };
  description: { en: string; es: string };
  category: string;
  variant: NewVariant;
};

export type NewVariant = { size: string; color: string; priceCents: number; stock: number };

export class DuplicateVariantError extends Error {}

export type VariantChanges = { priceCents?: number; stock?: number };

@Injectable()
export class AdminProductsRepository implements OnModuleDestroy {
  private readonly pool: Pool;

  constructor() {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error('DATABASE_URL is required');
    this.pool = new Pool({ connectionString });
  }

  async create(product: NewProduct): Promise<string> {
    const client = await this.pool.connect();
    const id = randomUUID();
    try {
      await client.query('BEGIN');
      await client.query(
        'INSERT INTO products (id, name_en, name_es, description_en, description_es, category) VALUES ($1, $2, $3, $4, $5, $6)',
        [id, product.name.en, product.name.es, product.description.en, product.description.es, product.category],
      );
      await client.query(
        'INSERT INTO product_variants (id, product_id, size, color, price_cents, stock) VALUES ($1, $2, $3, $4, $5, $6)',
        [randomUUID(), id, product.variant.size, product.variant.color, product.variant.priceCents, product.variant.stock],
      );
      await client.query('COMMIT');
      return id;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async addVariant(productId: string, variant: NewVariant): Promise<string | undefined> {
    const id = randomUUID();
    try {
      const result = await this.pool.query(
        `INSERT INTO product_variants (id, product_id, size, color, price_cents, stock)
         SELECT $1, id, $3, $4, $5, $6 FROM products WHERE id = $2 AND active`,
        [id, productId, variant.size, variant.color, variant.priceCents, variant.stock],
      );
      return result.rowCount === 1 ? id : undefined;
    } catch (error) {
      if ((error as { code?: string }).code === '23505') throw new DuplicateVariantError();
      throw error;
    }
  }

  async updateVariant(productId: string, variantId: string, changes: VariantChanges): Promise<boolean> {
    const result = await this.pool.query(
      `UPDATE product_variants p
       SET price_cents = COALESCE($3, price_cents), stock = COALESCE($4, stock)
       FROM products pr
       WHERE p.id = $2 AND p.product_id = $1 AND pr.id = p.product_id AND pr.active`,
      [productId, variantId, changes.priceCents ?? null, changes.stock ?? null],
    );
    return result.rowCount === 1;
  }

  /** Returns undefined when the product is missing, otherwise the previous image key (or null). */
  async setImageKey(productId: string, key: string): Promise<{ previous: string | null } | undefined> {
    const result = await this.pool.query<{ previous: string | null }>(
      `UPDATE products p SET image_key = $2
       FROM (SELECT id, image_key AS previous FROM products WHERE id = $1 AND active FOR UPDATE) old
       WHERE p.id = old.id
       RETURNING old.previous`,
      [productId, key],
    );
    return result.rows[0];
  }

  async deactivate(productId: string): Promise<boolean> {
    const result = await this.pool.query('UPDATE products SET active = false WHERE id = $1 AND active', [productId]);
    return result.rowCount === 1;
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }
}
