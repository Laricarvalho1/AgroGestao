import { db, Executor } from "./db";
import { desc, eq, ilike, and, isNull, sql, DrizzleQueryError } from "drizzle-orm";

import * as schema from "./schema";
import { UserDatabaseRow } from "@/modules/users/user.entity";
import { RegisterUserDTO } from "@/modules/users/register-user.dto";
import { ServiceOrderDatabaseRow } from "@/modules/service-orders/service-order.entity";
import { CloseServiceOrderDTO } from "@/modules/service-orders/close-service-order.dto";
import { FinancialEntryDatabaseRow } from "@/modules/financial/financial-entry.entity";
import { CreateFinancialEntryDTO } from "@/modules/financial/financial-entry.dto";
import { CreateHarvestRecordDTO } from "@/modules/harvest-records/create-harvest-record.dto";
import { SupplyCategory } from "./schema";
import {
  CreateSupplyEntryInput,
  CreateSupplyInput,
  newAverageCost,
  SupplyItem,
  toSupplyItem,
  UpdateSupplyInput,
} from "@/modules/supplies/supply";

export async function createUser(
  user: RegisterUserDTO,
  password_hash: string,
): Promise<UserDatabaseRow> {
  return (
    await db
      .insert(schema.userTable)
      .values({
        name: user.name,
        email: user.email,
        role: user.role,
        password_hash,
      })
      .returning()
  )[0];
}

export async function getUserByEmail(email: string): Promise<UserDatabaseRow> {
  return (
    await db
      .select()
      .from(schema.userTable)
      .where(eq(schema.userTable.email, email))
  )[0];
}

export async function closeServiceOrder(
  osId: string,
  dto: CloseServiceOrderDTO,
): Promise<ServiceOrderDatabaseRow> {
  return await db.transaction(async (tx) => {
    const existingOs = (
      await tx
        .select()
        .from(schema.serviceOrdersTable)
        .where(eq(schema.serviceOrdersTable.id, osId))
    )[0];

    if (!existingOs) throw new Error("NOT_FOUND");
    if (existingOs.status === "COMPLETED") throw new Error("ALREADY_COMPLETED");

    const updatedOs = (
      await tx
        .update(schema.serviceOrdersTable)
        .set({
          parts_cost: dto.parts_cost.toFixed(2),
          labor_cost: dto.labor_cost.toFixed(2),
          status: "COMPLETED",
          updated_at: new Date(),
        })
        .where(eq(schema.serviceOrdersTable.id, osId))
        .returning()
    )[0];

    const equipment = (
      await tx
        .update(schema.equipmentsTable)
        .set({
          status: "AVAILABLE",
          updated_at: new Date(),
        })
        .where(eq(schema.equipmentsTable.id, existingOs.equipment_id))
        .returning()
    )[0];

    const totalCost = dto.parts_cost + dto.labor_cost;

    await tx.insert(schema.financialEntriesTable).values({
      property_id: equipment.property_id,
      harvest_id: dto.harvest_id ?? null,
      type: "EXPENSE",
      category: "Mecanização / Frota",
      amount: totalCost.toFixed(2),
      entry_date: new Date(),
    });

    return updatedOs;
  });
}

export async function listFinancialEntries(): Promise<
  FinancialEntryDatabaseRow[]
> {
  return await db
    .select()
    .from(schema.financialEntriesTable)
    .orderBy(desc(schema.financialEntriesTable.entry_date));
}

export async function createFinancialEntry(
  dto: CreateFinancialEntryDTO,
): Promise<FinancialEntryDatabaseRow> {
  return (
    await db
      .insert(schema.financialEntriesTable)
      .values({
        property_id: dto.property_id,
        harvest_id: dto.harvest_id,
        type: dto.type,
        category: dto.category,
        amount: dto.amount.toFixed(2),
        entry_date: dto.entry_date,
      })
      .returning()
  )[0];
}

export async function updateFinancialEntry(
  id: string,
  data: Partial<{
    property_id: string;
    harvest_id: string | null;
    type: "INCOME" | "EXPENSE";
    category: string;
    amount: number;
    entry_date: Date;
  }>,
): Promise<FinancialEntryDatabaseRow | undefined> {
  return (
    await db
      .update(schema.financialEntriesTable)
      .set({
        property_id: data.property_id,
        harvest_id: data.harvest_id,
        type: data.type,
        category: data.category,
        amount: data.amount !== undefined ? data.amount.toFixed(2) : undefined,
        entry_date: data.entry_date,
        updated_at: new Date(),
      })
      .where(eq(schema.financialEntriesTable.id, id))
      .returning()
  )[0];
}

export async function deleteFinancialEntry(id: string): Promise<boolean> {
  const deleted = await db
    .delete(schema.financialEntriesTable)
    .where(eq(schema.financialEntriesTable.id, id))
    .returning();
  return deleted.length > 0;
}

// 1-Registrar Apontamento de Colheita e calcular rendimento (UC07)
export async function createHarvestRecord(dto: CreateHarvestRecordDTO) {
  return await db.transaction(async (tx) => {
    // Busca a safra para validar se está em andamento
    const harvest = (
      await tx
        .select()
        .from(schema.harvestsTable)
        .where(eq(schema.harvestsTable.id, dto.harvest_id))
    )[0];

    if (!harvest) throw new Error("HARVEST_NOT_FOUND");
    if (harvest.status !== "Em Andamento" && harvest.status !== "IN_PROGRESS") {
      throw new Error("HARVEST_NOT_ACTIVE");
    }

    // Insere o novo apontamento de colheita
    const newRecord = (
      await tx
        .insert(schema.harvestRecordsTable)
        .values({
          harvest_id: dto.harvest_id,
          volume_harvested: dto.volume_harvested.toFixed(2),
          unit: dto.unit,
          weighing_ticket: dto.weighing_ticket,
          storage_destination: dto.storage_destination,
          harvest_date: dto.harvest_date ?? new Date(),
        })
        .returning()
    )[0];

    //busca todos os apontamentos daquela safra para calcular o acumulado
    const allRecords = await tx
      .select()
      .from(schema.harvestRecordsTable)
      .where(eq(schema.harvestRecordsTable.harvest_id, dto.harvest_id));

    const totalHarvested = allRecords.reduce(
      (acc, item) => acc + Number(item.volume_harvested),
      0
    );

    return {
      record: newRecord,
      accumulated_volume: totalHarvested,
    };
  });
}

// 2-Listar lançamentos financeiros filtrados para o DRE (UC12)
export async function getFinancialEntriesForDRE(filters: {
  property_id: string;
  harvest_id?: string;
  start_date?: Date;
  end_date?: Date;
}) {
  const entries = await db
    .select()
    .from(schema.financialEntriesTable)
    .where(eq(schema.financialEntriesTable.property_id, filters.property_id))
    .orderBy(desc(schema.financialEntriesTable.entry_date));

  //filtra em memória por safra e janela de datas (caso informados)
  return entries.filter((entry) => {
    if (filters.harvest_id && entry.harvest_id !== filters.harvest_id) {
      return false;
    }
    if (filters.start_date && entry.entry_date < filters.start_date) {
      return false;
    }
    if (filters.end_date && entry.entry_date > filters.end_date) {
      return false;
    }
    return true;
  });
}
export type ListSupplyFilters = {
  search?: string;
  category?: SupplyCategory;
  includeInactive?: boolean;
}

export async function supplyHasMovements(exec: Executor, supplyId: string): Promise<boolean> {
  const [movement] = await exec
    .select({ id: schema.stockMovementsTable.id })
    .from(schema.stockMovementsTable)
    .innerJoin(schema.supplyLotsTable, eq(schema.supplyLotsTable.id, schema.stockMovementsTable.lot_id))
    .where(eq(schema.supplyLotsTable.supply_id, supplyId))
    .limit(1);
  return movement !== undefined;
}

export type UpdateSupplyErrorCode = "NOT_FOUND" | "SUPPLY_LOCKED" | "DUPLICATE";

export class UpdateSupplyError extends Error {
  constructor(readonly code: UpdateSupplyErrorCode) {
    super(code);
  }
}

function isUniqueViolation(err: unknown): boolean {
  return err instanceof DrizzleQueryError && (err.cause as { code?: string } | undefined)?.code === "23505";
}

export async function updateSupply(id: string, changes: UpdateSupplyInput): Promise<{ ok: true, value: SupplyItem } | { ok: false, code: UpdateSupplyErrorCode }> {
  try {
    const value = await db.transaction(async (tx) => {
    const [current] = await tx.select().from(schema.suppliesTable)
      .where(eq(schema.suppliesTable.id, id)).for("update");
    if (!current) throw new UpdateSupplyError("NOT_FOUND");
    const changesLocked =
      (changes.unit !== undefined && changes.unit !== current.unit) ||
      (changes.category !== undefined && changes.category !== current.category);
    if (changesLocked && (await supplyHasMovements(tx, id))) throw new UpdateSupplyError("SUPPLY_LOCKED");
    const [updated] = await tx.update(schema.suppliesTable)
      .set({
        name: changes.name,
        category: changes.category,
        unit: changes.unit,
        min_stock: changes.min_stock,
        active: changes.active,
        updated_at: new Date(),
      })
      .where(eq(schema.suppliesTable.id, id))
      .returning();
    return toSupplyItem(updated, await getSupplyBalance(tx, id));
    });

    return { ok: true, value }
  } catch (err) {
    if (err instanceof UpdateSupplyError) return { ok: false, code: err.code };
    if (isUniqueViolation(err)) return { ok: false, code: "DUPLICATE" };
    throw err;

  }
}



const lotBalanceSum = sql<number>`coalesce(sum(${schema.supplyLotsTable.balance}), 0)`.mapWith(Number);

export async function listSupplies(filters: ListSupplyFilters): Promise<SupplyItem[]> {
  const rows = await db
    .select({ supply: schema.suppliesTable, balance: lotBalanceSum })
    .from(schema.suppliesTable)
    .leftJoin(schema.supplyLotsTable, eq(schema.supplyLotsTable.supply_id, schema.suppliesTable.id))
    .where(
      and(
        filters.includeInactive ? undefined : eq(schema.suppliesTable.active, true),
        filters.search ? ilike(schema.suppliesTable.name, `%${filters.search}%`) : undefined,
        filters.category ? eq(schema.suppliesTable.category, filters.category) : undefined,
      ),
    )
    .groupBy(schema.suppliesTable.id)
    .orderBy(schema.suppliesTable.name);
  return rows.map((row) => toSupplyItem(row.supply, row.balance));
}

export async function getSupplyBalance(exec: Executor, supplyId: string): Promise<number> {
  const [row] = await exec
    .select({ balance: lotBalanceSum })
    .from(schema.supplyLotsTable)
    .where(eq(schema.supplyLotsTable.supply_id, supplyId));
  return row.balance;
}




export type CreateSupplyErrorCode = "DUPLICATE";

export async function createSupply(
  input: CreateSupplyInput,
): Promise<{ ok: true; value: SupplyItem } | { ok: false; code: CreateSupplyErrorCode }> {
  try {
    const [created] = await db
      .insert(schema.suppliesTable)
      .values({
        name: input.name,
        category: input.category,
        unit: input.unit,
        min_stock: input.min_stock,
      })
      .returning();
    return { ok: true, value: toSupplyItem(created, 0) };
  } catch (err) {
    if (isUniqueViolation(err)) return { ok: false, code: "DUPLICATE" };
    throw err;
  }
}

export type CreateSupplyEntryErrorCode =
  | "NOT_FOUND"
  | "SUPPLY_INACTIVE"
  | "LOT_REQUIRED"
  | "EXPIRY_REQUIRES_LOT"
  | "EXPIRED_LOT"
  | "LOT_EXPIRY_MISMATCH";

export class CreateSupplyEntryError extends Error {
  constructor(readonly code: CreateSupplyEntryErrorCode) {
    super(code);
  }
}

export async function createSupplyEntry(
  supplyId: string,
  userId: string,
  input: CreateSupplyEntryInput,
  today: string,
): Promise<{ ok: true; value: SupplyItem } | { ok: false; code: CreateSupplyEntryErrorCode }> {
  try {
    const value = await db.transaction(async (tx) => {
      const [supply] = await tx
        .select()
        .from(schema.suppliesTable)
        .where(eq(schema.suppliesTable.id, supplyId))
        .for("update");
      if (!supply) throw new CreateSupplyEntryError("NOT_FOUND");
      if (!supply.active) throw new CreateSupplyEntryError("SUPPLY_INACTIVE");
      if (supply.category === "CROP_PROTECTION" && (!input.lot_number || !input.expiry_date))
        throw new CreateSupplyEntryError("LOT_REQUIRED");
      if (input.expiry_date && !input.lot_number) throw new CreateSupplyEntryError("EXPIRY_REQUIRES_LOT");

      const [existingLot] = await tx
        .select()
        .from(schema.supplyLotsTable)
        .where(
          and(
            eq(schema.supplyLotsTable.supply_id, supplyId),
            input.lot_number
              ? eq(schema.supplyLotsTable.lot_number, input.lot_number)
              : isNull(schema.supplyLotsTable.lot_number),
          ),
        );
      if (existingLot?.expiry_date && input.expiry_date && existingLot.expiry_date !== input.expiry_date)
        throw new CreateSupplyEntryError("LOT_EXPIRY_MISMATCH");

      const expiryDate = input.expiry_date ?? existingLot?.expiry_date ?? null;
      if (expiryDate && expiryDate < today) throw new CreateSupplyEntryError("EXPIRED_LOT");

      const balanceBefore = await getSupplyBalance(tx, supplyId);

      const [lot] = existingLot
        ? await tx
            .update(schema.supplyLotsTable)
            .set({
              balance: sql`${schema.supplyLotsTable.balance} + ${input.quantity}`,
              expiry_date: expiryDate,
              updated_at: new Date(),
            })
            .where(eq(schema.supplyLotsTable.id, existingLot.id))
            .returning()
        : await tx
            .insert(schema.supplyLotsTable)
            .values({
              supply_id: supplyId,
              lot_number: input.lot_number ?? null,
              expiry_date: expiryDate,
              balance: input.quantity,
            })
            .returning();

      const [updatedSupply] = await tx
        .update(schema.suppliesTable)
        .set({
          average_cost: newAverageCost(balanceBefore, supply.average_cost, input.quantity, input.unit_cost),
          updated_at: new Date(),
        })
        .where(eq(schema.suppliesTable.id, supplyId))
        .returning();

      const balanceAfter = await getSupplyBalance(tx, supplyId);

      await tx.insert(schema.stockMovementsTable).values({
        lot_id: lot.id,
        user_id: userId,
        type: "PURCHASE_IN",
        quantity: input.quantity,
        resulting_balance: balanceAfter,
        unit_cost: input.unit_cost,
        movement_date: input.movement_date,
      });

      return toSupplyItem(updatedSupply, balanceAfter);
    });
    return { ok: true, value };
  } catch (err) {
    if (err instanceof CreateSupplyEntryError) return { ok: false, code: err.code };
    throw err;
  }
}