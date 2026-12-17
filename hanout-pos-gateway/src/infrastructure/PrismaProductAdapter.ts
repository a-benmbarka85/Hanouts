/**
 * Prisma Adapter - Product Repository Implementation
 * Infrastructure Layer: Database adapter for PostgreSQL
 * ASVS L3 compliance: tenant isolation via query filters
 */

import { PrismaClient } from '@prisma/client'
import { Product } from '../domain/Product'
import { ProductRepository } from '../ports/ProductRepository'
import { Decimal } from 'decimal.js'

export class PrismaProductAdapter implements ProductRepository {
  private prisma: PrismaClient

  constructor(prisma: PrismaClient) {
    this.prisma = prisma
  }

  async findByBarcode(barcode: string, tenantId: string): Promise<Product | null> {
    // First try to find by UPC
    const productByUpc = await this.prisma.product.findFirst({
      where: {
        upc: barcode,
        tenantId,
        isActive: true,
      },
      include: {
        stock: true,
      },
    })

    if (productByUpc) {
      return Product.create({
        id: productByUpc.id,
        tenantId: productByUpc.tenantId,
        sku: productByUpc.sku,
        upc: productByUpc.upc,
        name: productByUpc.name,
        description: productByUpc.description,
        category: productByUpc.category,
        purchasePrice: new Decimal(productByUpc.purchasePrice.toString()),
        salePrice: new Decimal(productByUpc.salePrice.toString()),
        isActive: productByUpc.isActive,
        stock: productByUpc.stock?.quantity ?? 0,
        createdAt: productByUpc.createdAt,
        updatedAt: productByUpc.updatedAt,
      })
    }

    // Fallback to SKU search
    const productBySku = await this.prisma.product.findFirst({
      where: {
        sku: barcode,
        tenantId,
        isActive: true,
      },
      include: {
        stock: true,
      },
    })

    if (productBySku) {
      return Product.create({
        id: productBySku.id,
        tenantId: productBySku.tenantId,
        sku: productBySku.sku,
        upc: productBySku.upc,
        name: productBySku.name,
        description: productBySku.description,
        category: productBySku.category,
        purchasePrice: new Decimal(productBySku.purchasePrice.toString()),
        salePrice: new Decimal(productBySku.salePrice.toString()),
        isActive: productBySku.isActive,
        stock: productBySku.stock?.quantity ?? 0,
        createdAt: productBySku.createdAt,
        updatedAt: productBySku.updatedAt,
      })
    }

    return null
  }

  async findById(id: string, tenantId: string): Promise<Product | null> {
    const product = await this.prisma.product.findFirst({
      where: {
        id,
        tenantId,
      },
      include: {
        stock: true,
      },
    })

    if (!product) {
      return null
    }

    return Product.create({
      id: product.id,
      tenantId: product.tenantId,
      sku: product.sku,
      upc: product.upc,
      name: product.name,
      description: product.description,
      category: product.category,
      purchasePrice: new Decimal(product.purchasePrice.toString()),
      salePrice: new Decimal(product.salePrice.toString()),
      isActive: product.isActive,
      stock: product.stock?.quantity ?? 0,
      createdAt: product.createdAt,
      updatedAt: product.updatedAt,
    })
  }

  async findBySku(sku: string, tenantId: string): Promise<Product | null> {
    const product = await this.prisma.product.findFirst({
      where: {
        sku,
        tenantId,
        isActive: true,
      },
      include: {
        stock: true,
      },
    })

    if (!product) {
      return null
    }

    return Product.create({
      id: product.id,
      tenantId: product.tenantId,
      sku: product.sku,
      upc: product.upc,
      name: product.name,
      description: product.description,
      category: product.category,
      purchasePrice: new Decimal(product.purchasePrice.toString()),
      salePrice: new Decimal(product.salePrice.toString()),
      isActive: product.isActive,
      stock: product.stock?.quantity ?? 0,
      createdAt: product.createdAt,
      updatedAt: product.updatedAt,
    })
  }

  async save(product: Product): Promise<void> {
    await this.prisma.product.upsert({
      where: { id: product.id },
      update: {
        tenantId: product.tenantId,
        sku: product.sku,
        upc: product.upc,
        name: product.name,
        description: product.description,
        category: product.category,
        purchasePrice: product.purchasePrice,
        salePrice: product.salePrice,
        isActive: product.isActive,
        stock: {
          upsert: {
            where: { productId: product.id },
            update: { quantity: product.stock },
            create: { productId: product.id, quantity: product.stock },
          },
        },
      },
      create: {
        id: product.id,
        tenantId: product.tenantId,
        sku: product.sku,
        upc: product.upc,
        name: product.name,
        description: product.description,
        category: product.category,
        purchasePrice: product.purchasePrice,
        salePrice: product.salePrice,
        isActive: product.isActive,
        stock: {
          create: { quantity: product.stock },
        },
      },
    })
  }
}