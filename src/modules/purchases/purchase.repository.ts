import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { localDate, newAverageCost } from "@/modules/supplies/supply";
import { and, desc, eq, ilike, inArray, isNull, ne, or, sql } from "drizzle-orm";
import {
  calculatePurchaseTotals,
  type PurchaseOrderInput,
  type SupplierInput,
} from "./purchase";

export class PurchaseDomainError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function listSuppliers(filters?: {
  search?: string;
  status?: "all" | "active" | "inactive";
}) {
  const conditions = [];

  if (filters?.status === "active") {
    conditions.push(eq(schema.suppliersTable.active, true));
  } else if (filters?.status === "inactive") {
    conditions.push(eq(schema.suppliersTable.active, false));
  }

  if (filters?.search?.trim()) {
    const term = `%${filters.search.trim()}%`;
    const digits = filters.search.replace(/\D/g, "");
    conditions.push(
      or(
        ilike(schema.suppliersTable.name, term),
        ilike(schema.suppliersTable.email, term),
        ilike(schema.suppliersTable.contact_name, term),
        digits
          ? ilike(schema.suppliersTable.document, `%${digits}%`)
          : ilike(schema.suppliersTable.document, term),
      ),
    );
  }

  return await db
    .select()
    .from(schema.suppliersTable)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(schema.suppliersTable.active), schema.suppliersTable.name);
}

export async function createSupplier(input: SupplierInput) {
  const duplicate = (
    await db
      .select({ id: schema.suppliersTable.id })
      .from(schema.suppliersTable)
      .where(eq(schema.suppliersTable.document, input.document))
      .limit(1)
  )[0];

  if (duplicate) {
    throw new PurchaseDomainError(
      409,
      "Já existe um fornecedor cadastrado com este CPF/CNPJ.",
    );
  }

  return (
    await db
      .insert(schema.suppliersTable)
      .values({
        name: input.name,
        document: input.document,
        phone: input.phone,
        email: input.email,
        contact_name: input.contact_name,
        address: input.address,
        active: true,
      })
      .returning()
  )[0];
}

export async function updateSupplier(id: string, input: SupplierInput) {
  const existing = (
    await db
      .select({ id: schema.suppliersTable.id })
      .from(schema.suppliersTable)
      .where(eq(schema.suppliersTable.id, id))
      .limit(1)
  )[0];

  if (!existing) {
    throw new PurchaseDomainError(404, "Fornecedor não encontrado.");
  }

  const duplicate = (
    await db
      .select({ id: schema.suppliersTable.id })
      .from(schema.suppliersTable)
      .where(
        and(
          eq(schema.suppliersTable.document, input.document),
          ne(schema.suppliersTable.id, id),
        ),
      )
      .limit(1)
  )[0];

  if (duplicate) {
    throw new PurchaseDomainError(
      409,
      "Outro fornecedor já está cadastrado com este CPF/CNPJ.",
    );
  }

  return (
    await db
      .update(schema.suppliersTable)
      .set({
        name: input.name,
        document: input.document,
        phone: input.phone,
        email: input.email,
        contact_name: input.contact_name,
        address: input.address,
        updated_at: new Date(),
      })
      .where(eq(schema.suppliersTable.id, id))
      .returning()
  )[0];
}

export async function toggleSupplierActive(id: string, active: boolean) {
  const updated = (
    await db
      .update(schema.suppliersTable)
      .set({
        active,
        updated_at: new Date(),
      })
      .where(eq(schema.suppliersTable.id, id))
      .returning()
  )[0];

  if (!updated) {
    throw new PurchaseDomainError(404, "Fornecedor não encontrado.");
  }

  return updated;
}

export async function listPurchaseOrders(filters?: {
  status?: string;
  supplierId?: string;
  search?: string;
}) {
  const conditions = [];

  if (
    filters?.status &&
    ["PENDING", "APPROVED", "RECEIVED", "CANCELLED"].includes(filters.status)
  ) {
    conditions.push(
      eq(
        schema.purchaseOrdersTable.status,
        filters.status as schema.PurchaseOrderStatus,
      ),
    );
  }

  if (filters?.supplierId) {
    conditions.push(
      eq(schema.purchaseOrdersTable.supplier_id, filters.supplierId),
    );
  }

  if (filters?.search?.trim()) {
    const term = `%${filters.search.trim()}%`;
    conditions.push(
      or(
        ilike(schema.purchaseOrdersTable.order_number, term),
        ilike(schema.suppliersTable.name, term),
        ilike(schema.purchaseOrdersTable.notes, term),
      ),
    );
  }

  const orders = await db
    .select({
      order: schema.purchaseOrdersTable,
      supplier_name: schema.suppliersTable.name,
      supplier_document: schema.suppliersTable.document,
      supplier_active: schema.suppliersTable.active,
    })
    .from(schema.purchaseOrdersTable)
    .innerJoin(
      schema.suppliersTable,
      eq(schema.purchaseOrdersTable.supplier_id, schema.suppliersTable.id),
    )
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(schema.purchaseOrdersTable.created_at));

  if (orders.length === 0) return [];

  const orderIds = orders.map((o) => o.order.id);
  const items = await db
    .select({
      item: schema.purchaseOrderItemsTable,
      supply_name: schema.suppliesTable.name,
      supply_unit: schema.suppliesTable.unit,
      supply_category: schema.suppliesTable.category,
    })
    .from(schema.purchaseOrderItemsTable)
    .innerJoin(
      schema.suppliesTable,
      eq(schema.purchaseOrderItemsTable.supply_id, schema.suppliesTable.id),
    )
    .where(inArray(schema.purchaseOrderItemsTable.purchase_order_id, orderIds));

  const itemsByOrder = new Map<
    string,
    Array<
      typeof schema.purchaseOrderItemsTable.$inferSelect & {
        supply_name: string;
        supply_unit: string;
        supply_category: string;
      }
    >
  >();

  for (const row of items) {
    const list = itemsByOrder.get(row.item.purchase_order_id) ?? [];
    list.push({
      ...row.item,
      supply_name: row.supply_name,
      supply_unit: row.supply_unit,
      supply_category: row.supply_category,
    });
    itemsByOrder.set(row.item.purchase_order_id, list);
  }

  return orders.map((row) => ({
    ...row.order,
    supplier_name: row.supplier_name,
    supplier_document: row.supplier_document,
    supplier_active: row.supplier_active,
    items: itemsByOrder.get(row.order.id) ?? [],
  }));
}

function generateOrderNumber(): string {
  const now = new Date();
  const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `OC-${stamp}-${rand}`;
}

export async function createPurchaseOrder(
  userId: string,
  input: PurchaseOrderInput,
) {
  return await db.transaction(async (tx) => {
    const supplier = (
      await tx
        .select()
        .from(schema.suppliersTable)
        .where(eq(schema.suppliersTable.id, input.supplier_id))
        .limit(1)
    )[0];

    if (!supplier) {
      throw new PurchaseDomainError(404, "Fornecedor não encontrado.");
    }
    if (!supplier.active) {
      throw new PurchaseDomainError(
        422,
        "Não é permitido emitir ordem de compra para fornecedor inativo.",
      );
    }

    const uniqueSupplyIds = [...new Set(input.items.map((i) => i.supply_id))];
    const supplies = await tx
      .select()
      .from(schema.suppliesTable)
      .where(inArray(schema.suppliesTable.id, uniqueSupplyIds));

    if (supplies.length !== uniqueSupplyIds.length) {
      throw new PurchaseDomainError(
        404,
        "Um ou mais insumos selecionados não foram encontrados.",
      );
    }

    const inactiveSupply = supplies.find((s) => !s.active);
    if (inactiveSupply) {
      throw new PurchaseDomainError(
        422,
        `O insumo "${inactiveSupply.name}" está inativo e não pode ser incluído em compras.`,
      );
    }

    const totals = calculatePurchaseTotals(
      input.items,
      input.additional_cost,
      input.discount_amount,
    );

    const [createdOrder] = await tx
      .insert(schema.purchaseOrdersTable)
      .values({
        order_number: generateOrderNumber(),
        supplier_id: input.supplier_id,
        created_by: userId,
        status: "PENDING",
        order_date: input.order_date,
        expected_delivery_date: input.expected_delivery_date,
        items_subtotal: totals.itemsSubtotal,
        additional_cost: totals.additionalCost,
        discount_amount: totals.discountAmount,
        total_amount: totals.totalAmount,
        notes: input.notes,
      })
      .returning();

    await tx.insert(schema.purchaseOrderItemsTable).values(
      totals.items.map((item) => ({
        purchase_order_id: createdOrder.id,
        supply_id: item.supply_id,
        quantity: item.quantity,
        unit_price: item.unit_price,
        total_price: item.total_price,
        lot_number: item.lot_number,
        expiry_date: item.expiry_date,
      })),
    );

    return createdOrder;
  });
}

export async function updatePurchaseOrder(
  id: string,
  input: PurchaseOrderInput,
) {
  return await db.transaction(async (tx) => {
    const existing = (
      await tx
        .select()
        .from(schema.purchaseOrdersTable)
        .where(eq(schema.purchaseOrdersTable.id, id))
        .for("update")
    )[0];

    if (!existing) {
      throw new PurchaseDomainError(404, "Ordem de compra não encontrada.");
    }

    if (existing.status !== "PENDING") {
      throw new PurchaseDomainError(
        422,
        "Operação bloqueada: somente ordens de compra Pendentes podem ser editadas.",
      );
    }

    const supplier = (
      await tx
        .select()
        .from(schema.suppliersTable)
        .where(eq(schema.suppliersTable.id, input.supplier_id))
        .limit(1)
    )[0];

    if (!supplier || !supplier.active) {
      throw new PurchaseDomainError(
        422,
        "Selecione um fornecedor válido e ativo.",
      );
    }

    const uniqueSupplyIds = [...new Set(input.items.map((i) => i.supply_id))];
    const supplies = await tx
      .select()
      .from(schema.suppliesTable)
      .where(inArray(schema.suppliesTable.id, uniqueSupplyIds));

    if (
      supplies.length !== uniqueSupplyIds.length ||
      supplies.some((s) => !s.active)
    ) {
      throw new PurchaseDomainError(
        422,
        "Um ou mais insumos informados estão inativos ou não existem.",
      );
    }

    const totals = calculatePurchaseTotals(
      input.items,
      input.additional_cost,
      input.discount_amount,
    );

    const [updatedOrder] = await tx
      .update(schema.purchaseOrdersTable)
      .set({
        supplier_id: input.supplier_id,
        order_date: input.order_date,
        expected_delivery_date: input.expected_delivery_date,
        items_subtotal: totals.itemsSubtotal,
        additional_cost: totals.additionalCost,
        discount_amount: totals.discountAmount,
        total_amount: totals.totalAmount,
        notes: input.notes,
        updated_at: new Date(),
      })
      .where(eq(schema.purchaseOrdersTable.id, id))
      .returning();

    await tx
      .delete(schema.purchaseOrderItemsTable)
      .where(eq(schema.purchaseOrderItemsTable.purchase_order_id, id));

    await tx.insert(schema.purchaseOrderItemsTable).values(
      totals.items.map((item) => ({
        purchase_order_id: id,
        supply_id: item.supply_id,
        quantity: item.quantity,
        unit_price: item.unit_price,
        total_price: item.total_price,
        lot_number: item.lot_number,
        expiry_date: item.expiry_date,
      })),
    );

    return updatedOrder;
  });
}

export async function approvePurchaseOrder(id: string) {
  return await db.transaction(async (tx) => {
    const existing = (
      await tx
        .select()
        .from(schema.purchaseOrdersTable)
        .where(eq(schema.purchaseOrdersTable.id, id))
        .for("update")
    )[0];

    if (!existing) {
      throw new PurchaseDomainError(404, "Ordem de compra não encontrada.");
    }

    if (existing.status !== "PENDING") {
      throw new PurchaseDomainError(
        422,
        "Apenas ordens com status Pendente podem ser aprovadas.",
      );
    }

    const [approved] = await tx
      .update(schema.purchaseOrdersTable)
      .set({
        status: "APPROVED",
        approved_at: new Date(),
        updated_at: new Date(),
      })
      .where(eq(schema.purchaseOrdersTable.id, id))
      .returning();

    return approved;
  });
}

export async function cancelPurchaseOrder(id: string, reason: string) {
  return await db.transaction(async (tx) => {
    const existing = (
      await tx
        .select()
        .from(schema.purchaseOrdersTable)
        .where(eq(schema.purchaseOrdersTable.id, id))
        .for("update")
    )[0];

    if (!existing) {
      throw new PurchaseDomainError(404, "Ordem de compra não encontrada.");
    }

    if (existing.status === "RECEIVED") {
      throw new PurchaseDomainError(
        422,
        "Não é possível cancelar uma ordem de compra que já teve o recebimento confirmado.",
      );
    }

    if (existing.status === "CANCELLED") {
      throw new PurchaseDomainError(
        409,
        "Esta ordem de compra já está cancelada.",
      );
    }

    const [cancelled] = await tx
      .update(schema.purchaseOrdersTable)
      .set({
        status: "CANCELLED",
        cancellation_reason: reason,
        cancelled_at: new Date(),
        updated_at: new Date(),
      })
      .where(eq(schema.purchaseOrdersTable.id, id))
      .returning();

    return cancelled;
  });
}

export async function receivePurchaseOrder(
  id: string,
  userId: string,
  payload?: {
    received_date?: string;
    items?: Array<{
      item_id: string;
      lot_number?: string | null;
      expiry_date?: string | null;
    }>;
  },
) {
  const today = localDate();
  const movementDate = payload?.received_date || today;

  return await db.transaction(async (tx) => {
    const order = (
      await tx
        .select()
        .from(schema.purchaseOrdersTable)
        .where(eq(schema.purchaseOrdersTable.id, id))
        .for("update")
    )[0];

    if (!order) {
      throw new PurchaseDomainError(404, "Ordem de compra não encontrada.");
    }

    if (order.status !== "APPROVED") {
      throw new PurchaseDomainError(
        422,
        order.status === "PENDING"
          ? "Aprove a ordem de compra antes de confirmar o recebimento."
          : "Somente ordens aprovadas e ainda não recebidas podem ser confirmadas.",
      );
    }

    const orderItems = await tx
      .select()
      .from(schema.purchaseOrderItemsTable)
      .where(eq(schema.purchaseOrderItemsTable.purchase_order_id, id));

    const overrides = new Map(
      (payload?.items ?? []).map((i) => [i.item_id, i]),
    );

    for (const item of orderItems) {
      const override = overrides.get(item.id);
      const lotNumber =
        override?.lot_number !== undefined
          ? override.lot_number
          : item.lot_number;
      const expiryDate =
        override?.expiry_date !== undefined
          ? override.expiry_date
          : item.expiry_date;

      const [supply] = await tx
        .select()
        .from(schema.suppliesTable)
        .where(eq(schema.suppliesTable.id, item.supply_id))
        .for("update");

      if (!supply || !supply.active) {
        throw new PurchaseDomainError(
          422,
          `O insumo vinculado ao item não está ativo no estoque.`,
        );
      }

      if (supply.category === "CROP_PROTECTION" && (!lotNumber || !expiryDate)) {
        throw new PurchaseDomainError(
          400,
          `O defensivo "${supply.name}" exige número de lote e validade para dar entrada no estoque.`,
        );
      }

      if (expiryDate && !lotNumber) {
        throw new PurchaseDomainError(
          400,
          `Informe o número do lote para registrar a validade de "${supply.name}".`,
        );
      }

      if (expiryDate && expiryDate < today) {
        throw new PurchaseDomainError(
          400,
          `Lote vencido para o insumo "${supply.name}" não pode dar entrada no estoque.`,
        );
      }

      const [existingLot] = await tx
        .select()
        .from(schema.supplyLotsTable)
        .where(
          and(
            eq(schema.supplyLotsTable.supply_id, item.supply_id),
            lotNumber
              ? eq(schema.supplyLotsTable.lot_number, lotNumber)
              : isNull(schema.supplyLotsTable.lot_number),
          ),
        );

      if (
        existingLot?.expiry_date &&
        expiryDate &&
        existingLot.expiry_date !== expiryDate
      ) {
        throw new PurchaseDomainError(
          409,
          `O lote "${lotNumber}" de "${supply.name}" já existe com outra validade (${existingLot.expiry_date}).`,
        );
      }

      const resolvedExpiry = expiryDate ?? existingLot?.expiry_date ?? null;

      const [{ total: balanceBeforeRaw }] = await tx
        .select({
          total: sql<number>`coalesce(sum(${schema.supplyLotsTable.balance}), 0)`,
        })
        .from(schema.supplyLotsTable)
        .where(eq(schema.supplyLotsTable.supply_id, item.supply_id));

      const balanceBefore = Number(balanceBeforeRaw ?? 0);

      const [lot] = existingLot
        ? await tx
            .update(schema.supplyLotsTable)
            .set({
              balance: sql`${schema.supplyLotsTable.balance} + ${item.quantity}`,
              expiry_date: resolvedExpiry,
              updated_at: new Date(),
            })
            .where(eq(schema.supplyLotsTable.id, existingLot.id))
            .returning()
        : await tx
            .insert(schema.supplyLotsTable)
            .values({
              supply_id: item.supply_id,
              lot_number: lotNumber ?? null,
              expiry_date: resolvedExpiry,
              balance: item.quantity,
            })
            .returning();

      await tx
        .update(schema.suppliesTable)
        .set({
          average_cost: newAverageCost(
            balanceBefore,
            supply.average_cost,
            item.quantity,
            item.unit_price,
          ),
          updated_at: new Date(),
        })
        .where(eq(schema.suppliesTable.id, item.supply_id));

      const [{ total: balanceAfterRaw }] = await tx
        .select({
          total: sql<number>`coalesce(sum(${schema.supplyLotsTable.balance}), 0)`,
        })
        .from(schema.supplyLotsTable)
        .where(eq(schema.supplyLotsTable.supply_id, item.supply_id));

      const balanceAfter = Number(balanceAfterRaw ?? 0);

      await tx.insert(schema.stockMovementsTable).values({
        lot_id: lot.id,
        user_id: userId,
        type: "PURCHASE_IN",
        quantity: item.quantity,
        resulting_balance: balanceAfter,
        unit_cost: item.unit_price,
        movement_date: movementDate,
        reason: `Recebimento da ordem ${order.order_number}`,
      });

      if (lotNumber !== item.lot_number || resolvedExpiry !== item.expiry_date) {
        await tx
          .update(schema.purchaseOrderItemsTable)
          .set({
            lot_number: lotNumber,
            expiry_date: resolvedExpiry,
          })
          .where(eq(schema.purchaseOrderItemsTable.id, item.id));
      }
    }

    const [receivedOrder] = await tx
      .update(schema.purchaseOrdersTable)
      .set({
        status: "RECEIVED",
        received_at: new Date(),
        updated_at: new Date(),
      })
      .where(eq(schema.purchaseOrdersTable.id, id))
      .returning();

    return receivedOrder;
  });
}