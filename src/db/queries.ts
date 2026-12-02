import { db, Executor } from "./db";
import { asc, desc, eq, gt, gte, ilike, and, inArray, isNotNull, isNull, lte, sql, DrizzleQueryError } from "drizzle-orm";

import { isHarvestClosedOrArchived } from "@/modules/financial/harvest-lock";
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
  AdjustSupplyStockFailure,
  AdjustSupplyStockInput,
  CreateSupplyEntryInput,
  CreateSupplyInput,
  newAverageCost,
  RecordSupplyLossFailure,
  RecordSupplyLossInput,
  lotStatus,
  SupplyAlerts,
  SupplyItem,
  SupplyLot,
  SupplyLotAlert,
  SupplyMovementFilters,
  SupplyMovementPage,
  toSupplyItem,
  toSupplyLot,
  UpdateSupplyInput,
} from "@/modules/supplies/supply";
import {
  FieldActivity,
  FieldActivityItem,
  isHarvestInProgress,
  RegisterFieldActivityFailure,
  RegisterFieldActivityInput,
} from "@/modules/field-activities/field-activity";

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

export async function getUserByEmail(
  email: string,
): Promise<UserDatabaseRow | undefined> {
  return (
    await db
      .select()
      .from(schema.userTable)
      .where(eq(schema.userTable.email, email))
  )[0];
}

export async function listUsers(): Promise<UserDatabaseRow[]> {
  return await db
    .select()
    .from(schema.userTable)
    .orderBy(asc(schema.userTable.name));
}

export async function getUserById(
  id: string,
): Promise<UserDatabaseRow | undefined> {
  return (
    await db
      .select()
      .from(schema.userTable)
      .where(eq(schema.userTable.id, id))
      .limit(1)
  )[0];
}

export async function updateUser(
  id: string,
  data: {
    name?: string;
    email?: string;
    role?: UserDatabaseRow["role"];
    active?: boolean;
    password_hash?: string;
  },
): Promise<UserDatabaseRow | undefined> {
  return (
    await db
      .update(schema.userTable)
      .set({
        ...data,
        updated_at: new Date(),
      })
      .where(eq(schema.userTable.id, id))
      .returning()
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

    // Disponibilidade só volta quando não houver outra OS aberta no equipamento
    const [outraAberta] = await tx
      .select({ id: schema.serviceOrdersTable.id })
      .from(schema.serviceOrdersTable)
      .where(
        and(
          eq(schema.serviceOrdersTable.equipment_id, existingOs.equipment_id),
          eq(schema.serviceOrdersTable.status, "OPEN"),
        ),
      )
      .limit(1);

    const equipment = (
      await tx
        .update(schema.equipmentsTable)
        .set({
          ...(outraAberta ? {} : { status: "AVAILABLE" as const }),
          updated_at: new Date(),
        })
        .where(eq(schema.equipmentsTable.id, existingOs.equipment_id))
        .returning()
    )[0];

    const totalCost = dto.parts_cost + dto.labor_cost;

    if (totalCost > 0) {
      await tx.insert(schema.financialEntriesTable).values({
        property_id: equipment.property_id,
        harvest_id: dto.harvest_id ?? null,
        type: "EXPENSE",
        category: "Mecanização / Frota",
        amount: totalCost.toFixed(2),
        entry_date: new Date(),
      });
    }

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

async function assertHarvestAllowsFinancialMutation(
  executor: Executor,
  harvestId: string | null | undefined,
): Promise<void> {
  if (!harvestId) return;

  const harvest = (
    await executor
      .select({
        id: schema.harvestsTable.id,
        status: schema.harvestsTable.status,
      })
      .from(schema.harvestsTable)
      .where(eq(schema.harvestsTable.id, harvestId))
      .limit(1)
  )[0];

  if (!harvest) {
    throw new Error("HARVEST_NOT_FOUND");
  }

  if (isHarvestClosedOrArchived(harvest.status)) {
    throw new Error("HARVEST_LOCKED");
  }
}

export async function assertContractAllowsFinancialMutation(
  contractId: string,
): Promise<void> {
  const contract = (
    await db
      .select({
        harvest_id: schema.salesContractsTable.harvest_id,
      })
      .from(schema.salesContractsTable)
      .where(eq(schema.salesContractsTable.id, contractId))
      .limit(1)
  )[0];

  if (!contract) return;
  await assertHarvestAllowsFinancialMutation(db, contract.harvest_id);
}

export async function createFinancialEntry(
  dto: CreateFinancialEntryDTO,
): Promise<FinancialEntryDatabaseRow> {
  return await db.transaction(async (tx) => {
    await assertHarvestAllowsFinancialMutation(tx, dto.harvest_id);

    return (
      await tx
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
  });
}

export type ReceiveFinancialEntryResult =
  | { ok: true; row: FinancialEntryDatabaseRow }
  | { ok: false; reason: "NOT_FOUND" | "NOT_CONTRACT_INCOME" | "ALREADY_RECEIVED" };

// RF-090: atualiza o mesmo lançamento de "A receber" para "Recebida"
export async function markFinancialEntryReceived(
  id: string,
  receivedAt: Date,
): Promise<ReceiveFinancialEntryResult> {
  return await db.transaction(async (tx) => {
    const [entry] = await tx
      .select()
      .from(schema.financialEntriesTable)
      .where(eq(schema.financialEntriesTable.id, id))
      .for("update");

    if (!entry) return { ok: false, reason: "NOT_FOUND" } as const;
    if (entry.type !== "INCOME" || !entry.contract_id) {
      return { ok: false, reason: "NOT_CONTRACT_INCOME" } as const;
    }
    if (entry.receipt_status === "RECEIVED") {
      return { ok: false, reason: "ALREADY_RECEIVED" } as const;
    }

    const [row] = await tx
      .update(schema.financialEntriesTable)
      .set({ receipt_status: "RECEIVED", received_at: receivedAt, updated_at: new Date() })
      .where(eq(schema.financialEntriesTable.id, id))
      .returning();

    return { ok: true, row } as const;
  });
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
  return await db.transaction(async (tx) => {
    const existing = (
      await tx
        .select()
        .from(schema.financialEntriesTable)
        .where(eq(schema.financialEntriesTable.id, id))
        .limit(1)
    )[0];

    if (!existing) {
      return undefined;
    }

    // Bloqueia edição se o lançamento já pertence a uma safra Concluída ou Arquivada
    await assertHarvestAllowsFinancialMutation(tx, existing.harvest_id);

    // Bloqueia vinculação a uma nova safra Concluída ou Arquivada
    if (
      data.harvest_id !== undefined &&
      data.harvest_id !== existing.harvest_id
    ) {
      await assertHarvestAllowsFinancialMutation(tx, data.harvest_id);
    }

    return (
      await tx
        .update(schema.financialEntriesTable)
        .set({
          property_id: data.property_id,
          harvest_id: data.harvest_id,
          type: data.type,
          category: data.category,
          amount:
            data.amount !== undefined ? data.amount.toFixed(2) : undefined,
          entry_date: data.entry_date,
          updated_at: new Date(),
        })
        .where(eq(schema.financialEntriesTable.id, id))
        .returning()
    )[0];
  });
}

export async function deleteFinancialEntry(id: string): Promise<boolean> {
  return await db.transaction(async (tx) => {
    const existing = (
      await tx
        .select({
          id: schema.financialEntriesTable.id,
          harvest_id: schema.financialEntriesTable.harvest_id,
        })
        .from(schema.financialEntriesTable)
        .where(eq(schema.financialEntriesTable.id, id))
        .limit(1)
    )[0];

    if (!existing) {
      return false;
    }

    await assertHarvestAllowsFinancialMutation(tx, existing.harvest_id);

    const deleted = await tx
      .delete(schema.financialEntriesTable)
      .where(eq(schema.financialEntriesTable.id, id))
      .returning();

    return deleted.length > 0;
  });
}
// 1-Registrar Apontamento de Colheita e calcular rendimento
export async function createHarvestRecord(dto: CreateHarvestRecordDTO) {
  return await db.transaction(async (tx) => {
    // Busca a safra para validar se está em andamento
    const harvest = (
      await tx
        .select({
          status: schema.harvestsTable.status,
          area_hectares: schema.plotsTable.area_hectares,
        })
        .from(schema.harvestsTable)
        .innerJoin(
          schema.plotsTable,
          eq(schema.harvestsTable.plot_id, schema.plotsTable.id)
        )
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

    // Busca todos os apontamentos daquela safra para calcular o acumulado
    const allRecords = await tx
      .select()
      .from(schema.harvestRecordsTable)
      .where(eq(schema.harvestRecordsTable.harvest_id, dto.harvest_id));

    const totalHarvested = allRecords.reduce(
      (acc, item) => acc + Number(item.volume_harvested),
      0
    );

    const areaHectares = Number(harvest.area_hectares);

    const yieldPerHectare =
      areaHectares > 0 ? Number((totalHarvested / areaHectares).toFixed(2)) : 0;

    return {
      record: newRecord,
      accumulated_volume: totalHarvested,
      area_hectares: areaHectares,
      yield_per_hectare: yieldPerHectare,
    };
  });
}
// 2-Listar lançamentos financeiros filtrados para o dre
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

export async function listSupplyLots(
  supplyId: string,
  today: string,
): Promise<{ ok: true; value: SupplyLot[] } | { ok: false; error: { code: "NOT_FOUND" } }> {
  const [supply] = await db
    .select({ id: schema.suppliesTable.id })
    .from(schema.suppliesTable)
    .where(eq(schema.suppliesTable.id, supplyId));
  if (!supply) return { ok: false, error: { code: "NOT_FOUND" } };

  const lots = await db
    .select()
    .from(schema.supplyLotsTable)
    .where(and(eq(schema.supplyLotsTable.supply_id, supplyId), gt(schema.supplyLotsTable.balance, 0)))
    .orderBy(sql`${schema.supplyLotsTable.expiry_date} asc nulls last`, schema.supplyLotsTable.created_at);
  return { ok: true, value: lots.map((lot) => toSupplyLot(lot, today)) };
}

export async function listSupplyAlerts(today: string): Promise<SupplyAlerts> {
  const supplies = await listSupplies({});

  const datedLots = await db
    .select({
      lot: schema.supplyLotsTable,
      supply_name: schema.suppliesTable.name,
      unit: schema.suppliesTable.unit,
    })
    .from(schema.supplyLotsTable)
    .innerJoin(schema.suppliesTable, eq(schema.suppliesTable.id, schema.supplyLotsTable.supply_id))
    .where(and(gt(schema.supplyLotsTable.balance, 0), isNotNull(schema.supplyLotsTable.expiry_date)))
    .orderBy(asc(schema.supplyLotsTable.expiry_date), asc(schema.suppliesTable.name));

  const expiringLots: SupplyLotAlert[] = [];
  const expiredLots: SupplyLotAlert[] = [];
  for (const { lot, supply_name, unit } of datedLots) {
    if (!lot.expiry_date) continue;
    const alert: SupplyLotAlert = {
      supply_id: lot.supply_id,
      supply_name,
      unit,
      lot_id: lot.id,
      lot_number: lot.lot_number,
      expiry_date: lot.expiry_date,
      balance: lot.balance,
    };
    const status = lotStatus(lot.expiry_date, today);
    if (status === "EXPIRING") expiringLots.push(alert);
    if (status === "EXPIRED") expiredLots.push(alert);
  }

  return {
    replenish: supplies.filter((supply) => supply.status === "REPLENISH"),
    expiring_lots: expiringLots,
    expired_lots: expiredLots,
  };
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

export class RegisterFieldActivityError extends Error {
  constructor(readonly failure: RegisterFieldActivityFailure) {
    super(failure.code);
  }
}

export async function registerFieldActivity(
  userId: string,
  input: RegisterFieldActivityInput,
  today: string,
): Promise<{ ok: true; value: FieldActivity } | { ok: false; error: RegisterFieldActivityFailure }> {
  try {
    const value = await db.transaction(async (tx) => {
      const [harvest] = await tx
        .select()
        .from(schema.harvestsTable)
        .where(eq(schema.harvestsTable.id, input.harvest_id));
      if (!harvest) throw new RegisterFieldActivityError({ code: "HARVEST_NOT_FOUND" });
      if (!isHarvestInProgress(harvest.status))
        throw new RegisterFieldActivityError({ code: "HARVEST_NOT_ACTIVE", details: { status: harvest.status } });

      const [equipment] = await tx
        .select()
        .from(schema.equipmentsTable)
        .where(eq(schema.equipmentsTable.id, input.equipment_id))
        .for("update");
      if (!equipment) throw new RegisterFieldActivityError({ code: "EQUIPMENT_NOT_FOUND" });
      if (equipment.status !== "AVAILABLE") throw new RegisterFieldActivityError({ code: "EQUIPMENT_UNAVAILABLE" });
      const currentHourMeter = Number(equipment.current_hour_meter);
      if (input.hour_meter < currentHourMeter)
        throw new RegisterFieldActivityError({
          code: "HOUR_METER_BELOW_CURRENT",
          details: { current: currentHourMeter },
        });

      const lotIds = input.items.map((item) => item.lot_id);
      const lotOwners = lotIds.length
        ? await tx
            .select({ id: schema.supplyLotsTable.id, supply_id: schema.supplyLotsTable.supply_id })
            .from(schema.supplyLotsTable)
            .where(inArray(schema.supplyLotsTable.id, lotIds))
        : [];
      const missingLot = lotIds.find((id) => !lotOwners.some((owner) => owner.id === id));
      if (missingLot) throw new RegisterFieldActivityError({ code: "LOT_NOT_FOUND", details: { lot_id: missingLot } });

      const supplyIds = [...new Set(lotOwners.map((owner) => owner.supply_id))];
      const supplies = supplyIds.length
        ? await tx
            .select()
            .from(schema.suppliesTable)
            .where(inArray(schema.suppliesTable.id, supplyIds))
            .orderBy(schema.suppliesTable.id)
            .for("update")
        : [];
      const lots = lotIds.length
        ? await tx.select().from(schema.supplyLotsTable).where(inArray(schema.supplyLotsTable.id, lotIds))
        : [];

      for (const item of input.items) {
        const lot = lots.find((candidate) => candidate.id === item.lot_id)!;
        const supply = supplies.find((candidate) => candidate.id === lot.supply_id)!;
        if (!supply.active)
          throw new RegisterFieldActivityError({ code: "SUPPLY_INACTIVE", details: { supply_id: supply.id } });
        if (lot.expiry_date && lot.expiry_date < today)
          throw new RegisterFieldActivityError({
            code: "EXPIRED_LOT",
            details: { lot_number: lot.lot_number, expiry_date: lot.expiry_date },
          });
        if (lot.balance < item.quantity)
          throw new RegisterFieldActivityError({
            code: "INSUFFICIENT_BALANCE",
            details: { lot_number: lot.lot_number, available: lot.balance, requested: item.quantity, unit: supply.unit },
          });
      }

      const [activity] = await tx
        .insert(schema.fieldActivitiesTable)
        .values({
          harvest_id: input.harvest_id,
          equipment_id: input.equipment_id,
          user_id: userId,
          activity_type: input.activity_type,
          activity_date: input.activity_date,
          hour_meter: input.hour_meter,
          notes: input.notes ?? null,
        })
        .returning();

      await tx
        .update(schema.equipmentsTable)
        .set({ current_hour_meter: input.hour_meter.toFixed(2), updated_at: new Date() })
        .where(eq(schema.equipmentsTable.id, input.equipment_id));

      const items: FieldActivityItem[] = [];
      for (const item of input.items) {
        const lot = lots.find((candidate) => candidate.id === item.lot_id)!;
        const supply = supplies.find((candidate) => candidate.id === lot.supply_id)!;

        await tx
          .update(schema.supplyLotsTable)
          .set({ balance: sql`${schema.supplyLotsTable.balance} - ${item.quantity}`, updated_at: new Date() })
          .where(eq(schema.supplyLotsTable.id, lot.id));
        const resultingBalance = await getSupplyBalance(tx, supply.id);

        await tx.insert(schema.stockMovementsTable).values({
          lot_id: lot.id,
          user_id: userId,
          type: "FIELD_APPLICATION_OUT",
          quantity: -item.quantity,
          resulting_balance: resultingBalance,
          unit_cost: supply.average_cost,
          movement_date: input.activity_date,
          harvest_id: input.harvest_id,
          field_activity_id: activity.id,
        });

        items.push({
          lot_id: lot.id,
          supply_id: supply.id,
          quantity: item.quantity,
          unit_cost: supply.average_cost,
          cost: Math.round(item.quantity * supply.average_cost * 100) / 100,
          resulting_balance: resultingBalance,
        });
      }

      const totalCost = Math.round(items.reduce((sum, item) => sum + item.cost, 0) * 100) / 100;
      if (totalCost > 0) {
        await tx.insert(schema.financialEntriesTable).values({
          property_id: equipment.property_id,
          harvest_id: input.harvest_id,
          type: "EXPENSE",
          category: "Insumos",
          amount: totalCost.toFixed(2),
          entry_date: new Date(`${input.activity_date}T12:00:00`),
        });
      }

      return {
        id: activity.id,
        harvest_id: activity.harvest_id,
        equipment_id: activity.equipment_id,
        activity_type: activity.activity_type,
        activity_date: activity.activity_date,
        hour_meter: activity.hour_meter,
        notes: activity.notes,
        total_cost: totalCost,
        items,
      };
    });
    return { ok: true, value };
  } catch (err) {
    if (err instanceof RegisterFieldActivityError) return { ok: false, error: err.failure };
    throw err;
  }
}

async function findLotForChange(
  exec: Executor,
  supplyId: string,
  lotId: string,
): Promise<
  | { ok: true; supply: schema.SupplySelect; lot: schema.SupplyLotSelect }
  | { ok: false; error: { code: "NOT_FOUND" } | { code: "LOT_NOT_FOUND" } }
> {
  const [supply] = await exec
    .select()
    .from(schema.suppliesTable)
    .where(eq(schema.suppliesTable.id, supplyId))
    .for("update");
  if (!supply) return { ok: false, error: { code: "NOT_FOUND" } };

  const [lot] = await exec
    .select()
    .from(schema.supplyLotsTable)
    .where(and(eq(schema.supplyLotsTable.id, lotId), eq(schema.supplyLotsTable.supply_id, supplyId)));
  if (!lot) return { ok: false, error: { code: "LOT_NOT_FOUND" } };

  return { ok: true, supply, lot };
}

async function writeLotChange(
  exec: Executor,
  change: {
    supply: schema.SupplySelect;
    lot: schema.SupplyLotSelect;
    delta: number;
    type: schema.StockMovementType;
    reason: string;
    userId: string;
    movementDate?: string;
  },
): Promise<number> {
  await exec
    .update(schema.supplyLotsTable)
    .set({ balance: sql`${schema.supplyLotsTable.balance} + ${change.delta}`, updated_at: new Date() })
    .where(eq(schema.supplyLotsTable.id, change.lot.id));
  const resultingBalance = await getSupplyBalance(exec, change.supply.id);

  await exec.insert(schema.stockMovementsTable).values({
    lot_id: change.lot.id,
    user_id: change.userId,
    type: change.type,
    quantity: change.delta,
    resulting_balance: resultingBalance,
    unit_cost: change.supply.average_cost,
    reason: change.reason,
    movement_date: change.movementDate,
  });
  return resultingBalance;
}

type AdjustSupplyStockResult = { ok: true; value: SupplyItem } | { ok: false; error: AdjustSupplyStockFailure };

export async function adjustSupplyStock(
  supplyId: string,
  userId: string,
  input: AdjustSupplyStockInput,
): Promise<AdjustSupplyStockResult> {
  return db.transaction(async (tx): Promise<AdjustSupplyStockResult> => {
    const found = await findLotForChange(tx, supplyId, input.lot_id);
    if (!found.ok) return found;
    const { supply, lot } = found;
    if (!supply.active) return { ok: false, error: { code: "SUPPLY_INACTIVE" } };

    const delta = input.direction === "INCREASE" ? input.quantity : -input.quantity;
    if (lot.balance + delta < 0)
      return {
        ok: false,
        error: {
          code: "INSUFFICIENT_BALANCE",
          details: { lot_number: lot.lot_number, available: lot.balance, requested: input.quantity, unit: supply.unit },
        },
      };

    const balance = await writeLotChange(tx, {
      supply,
      lot,
      delta,
      type: "INVENTORY_ADJUSTMENT",
      reason: input.reason,
      userId,
      movementDate: input.movement_date,
    });
    return { ok: true, value: toSupplyItem(supply, balance) };
  });
}

type RecordSupplyLossResult = { ok: true; value: SupplyItem } | { ok: false; error: RecordSupplyLossFailure };

export async function recordSupplyLoss(
  supplyId: string,
  userId: string,
  input: RecordSupplyLossInput,
): Promise<RecordSupplyLossResult> {
  return db.transaction(async (tx): Promise<RecordSupplyLossResult> => {
    const found = await findLotForChange(tx, supplyId, input.lot_id);
    if (!found.ok) return found;
    const { supply, lot } = found;

    if (lot.balance < input.quantity)
      return {
        ok: false,
        error: {
          code: "INSUFFICIENT_BALANCE",
          details: { lot_number: lot.lot_number, available: lot.balance, requested: input.quantity, unit: supply.unit },
        },
      };

    const balance = await writeLotChange(tx, {
      supply,
      lot,
      delta: -input.quantity,
      type: "LOSS_DISPOSAL",
      reason: input.reason,
      userId,
      movementDate: input.movement_date,
    });
    return { ok: true, value: toSupplyItem(supply, balance) };
  });
}

const supplyMovementPageSize = 50;

export async function listSupplyMovements(
  supplyId: string,
  filters: SupplyMovementFilters,
): Promise<{ ok: true; value: SupplyMovementPage } | { ok: false; error: { code: "NOT_FOUND" } }> {
  const [supply] = await db
    .select({ id: schema.suppliesTable.id })
    .from(schema.suppliesTable)
    .where(eq(schema.suppliesTable.id, supplyId));
  if (!supply) return { ok: false, error: { code: "NOT_FOUND" } };

  const conditions = and(
    eq(schema.supplyLotsTable.supply_id, supplyId),
    filters.type ? eq(schema.stockMovementsTable.type, filters.type) : undefined,
    filters.from ? gte(schema.stockMovementsTable.movement_date, filters.from) : undefined,
    filters.to ? lte(schema.stockMovementsTable.movement_date, filters.to) : undefined,
  );

  const [{ total }] = await db
    .select({ total: sql<number>`count(*)`.mapWith(Number) })
    .from(schema.stockMovementsTable)
    .innerJoin(schema.supplyLotsTable, eq(schema.supplyLotsTable.id, schema.stockMovementsTable.lot_id))
    .where(conditions);

  const items = await db
    .select({
      id: schema.stockMovementsTable.id,
      type: schema.stockMovementsTable.type,
      quantity: schema.stockMovementsTable.quantity,
      resulting_balance: schema.stockMovementsTable.resulting_balance,
      unit_cost: schema.stockMovementsTable.unit_cost,
      movement_date: schema.stockMovementsTable.movement_date,
      created_at: schema.stockMovementsTable.created_at,
      lot_number: schema.supplyLotsTable.lot_number,
      user_name: schema.userTable.name,
      reason: schema.stockMovementsTable.reason,
      harvest_id: schema.stockMovementsTable.harvest_id,
      field_activity_id: schema.stockMovementsTable.field_activity_id,
    })
    .from(schema.stockMovementsTable)
    .innerJoin(schema.supplyLotsTable, eq(schema.supplyLotsTable.id, schema.stockMovementsTable.lot_id))
    .innerJoin(schema.userTable, eq(schema.userTable.id, schema.stockMovementsTable.user_id))
    .where(conditions)
    .orderBy(desc(schema.stockMovementsTable.created_at), desc(schema.stockMovementsTable.id))
    .limit(supplyMovementPageSize)
    .offset((filters.page - 1) * supplyMovementPageSize);

  return { ok: true, value: { items, total, page: filters.page, page_size: supplyMovementPageSize } };
}