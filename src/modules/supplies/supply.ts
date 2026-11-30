import {
  stockMovementTypeEnum,
  supplyCategoryEnum,
  SupplyLotSelect,
  SupplySelect,
  supplyUnitEnum,
  type StockMovementType,
  type SupplyCategory,
  type SupplyUnit,
} from "@/db/schema";
import z from "zod";

export type SupplyStockStatus = "NORMAL" | "REPLENISH";

export type SupplyItem = {
  id: string;
  name: string;
  category: SupplyCategory;
  unit: SupplyUnit;
  min_stock: number;
  average_cost: number;
  active: boolean;
  balance: number;
  total_value: number;
  status: SupplyStockStatus;
};


export const supplyFiltersSchema = z
  .object({
    busca: z.string().trim().min(1).optional(),
    categoria: z.enum(supplyCategoryEnum.enumValues, { error: "Categoria inválida" }).optional(),
    inativos: z.enum(["true", "false"]).optional(),
  })
  .transform((p) => ({
    search: p.busca,
    category: p.categoria,
    includeInactive: p.inativos === "true",
  }));

export type CreateSupplyInput = {
  name: string;
  category: SupplyCategory;
  unit: SupplyUnit;
  min_stock: number;
};

export type UpdateSupplyInput = {
  name?: string;
  category?: SupplyCategory;
  unit?: SupplyUnit;
  min_stock?: number;
  active?: boolean;
};

const supplyName = z.string().trim().min(1, "Informe o nome do insumo").max(150);
const supplyCategory = z.enum(supplyCategoryEnum.enumValues, { error: "Categoria inválida" });
const supplyUnit = z.enum(supplyUnitEnum.enumValues, { error: "Unidade inválida" });
const supplyMinStock = z.number({ error: "Informe o estoque mínimo" }).min(0, "Estoque mínimo não pode ser negativo");

export const createSupplySchema = z.object({
  name: supplyName,
  category: supplyCategory,
  unit: supplyUnit,
  min_stock: supplyMinStock,
}) satisfies z.ZodType<CreateSupplyInput>;

export const updateSupplySchema = z.object({
  name: supplyName.optional(),
  category: supplyCategory.optional(),
  unit: supplyUnit.optional(),
  min_stock: supplyMinStock.optional(),
  active: z.boolean({ error: "Informe se o insumo está ativo" }).optional(),
}) satisfies z.ZodType<UpdateSupplyInput>;



export type CreateSupplyEntryInput = {
  quantity: number;
  unit_cost: number;
  lot_number?: string;
  expiry_date?: string;
  movement_date?: string;
};

const movementQuantity = z.number({ error: "Informe a quantidade" }).positive("Quantidade deve ser maior que zero");
const movementDate = z.iso.date({ error: "Data deve estar no formato AAAA-MM-DD" });
const movementReason = z.string({ error: "Informe a justificativa" }).trim().min(1, "Informe a justificativa").max(255);
const lotId = z.uuid({ error: "Lote inválido" });

export const createSupplyEntrySchema = z.object({
  quantity: movementQuantity,
  unit_cost: z.number({ error: "Informe o custo unitário" }).min(0, "Custo unitário não pode ser negativo"),
  lot_number: z.string().trim().max(50).optional().transform((lot) => lot || undefined),
  expiry_date: z.iso.date({ error: "Validade deve estar no formato AAAA-MM-DD" }).optional(),
  movement_date: movementDate.optional(),
}) satisfies z.ZodType<CreateSupplyEntryInput>;

export type AdjustSupplyStockInput = {
  lot_id: string;
  direction: "INCREASE" | "DECREASE";
  quantity: number;
  reason: string;
  movement_date?: string;
};

export const adjustSupplyStockSchema = z.object({
  lot_id: lotId,
  direction: z.enum(["INCREASE", "DECREASE"], { error: "Informe se o ajuste aumenta ou diminui o saldo" }),
  quantity: movementQuantity,
  reason: movementReason,
  movement_date: movementDate.optional(),
}) satisfies z.ZodType<AdjustSupplyStockInput>;

export type InsufficientBalanceDetails = {
  lot_number: string | null;
  available: number;
  requested: number;
  unit: SupplyUnit;
};

export type AdjustSupplyStockFailure =
  | { code: "NOT_FOUND" }
  | { code: "LOT_NOT_FOUND" }
  | { code: "SUPPLY_INACTIVE" }
  | { code: "INSUFFICIENT_BALANCE"; details: InsufficientBalanceDetails };

export type RecordSupplyLossInput = {
  lot_id: string;
  quantity: number;
  reason: string;
  movement_date?: string;
};

export const recordSupplyLossSchema = z.object({
  lot_id: lotId,
  quantity: movementQuantity,
  reason: movementReason,
  movement_date: movementDate.optional(),
}) satisfies z.ZodType<RecordSupplyLossInput>;

export type RecordSupplyLossFailure =
  | { code: "NOT_FOUND" }
  | { code: "LOT_NOT_FOUND" }
  | { code: "INSUFFICIENT_BALANCE"; details: InsufficientBalanceDetails };

export function insufficientBalanceMessage(details: InsufficientBalanceDetails): string {
  return `Saldo insuficiente no lote ${details.lot_number ?? "sem número"}: disponível ${details.available.toLocaleString("pt-BR")} ${details.unit}`;
}

export type SupplyMovementFilters = {
  type?: StockMovementType;
  from?: string;
  to?: string;
  page: number;
};

export const supplyMovementFiltersSchema = z
  .object({
    tipo: z.enum(stockMovementTypeEnum.enumValues, { error: "Tipo de movimentação inválido" }).optional(),
    de: z.iso.date({ error: "Data inicial deve estar no formato AAAA-MM-DD" }).optional(),
    ate: z.iso.date({ error: "Data final deve estar no formato AAAA-MM-DD" }).optional(),
    pagina: z.coerce.number({ error: "Página inválida" }).int("Página inválida").min(1, "Página inválida").default(1),
  })
  .transform((p) => ({ type: p.tipo, from: p.de, to: p.ate, page: p.pagina })) satisfies z.ZodType<SupplyMovementFilters>;

export type SupplyMovement = {
  id: string;
  type: StockMovementType;
  quantity: number;
  resulting_balance: number;
  unit_cost: number;
  movement_date: string;
  created_at: Date;
  lot_number: string | null;
  user_name: string;
  reason: string | null;
  harvest_id: string | null;
  field_activity_id: string | null;
};

export type SupplyMovementPage = {
  items: SupplyMovement[];
  total: number;
  page: number;
  page_size: number;
};

export function newAverageCost(balance: number, averageCost: number, quantity: number, unitCost: number): number {
  return (balance * averageCost + quantity * unitCost) / (balance + quantity);
}

export function localDate(date: Date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export type SupplyLotStatus = "NORMAL" | "EXPIRING" | "EXPIRED";

export type SupplyLot = {
  id: string;
  lot_number: string | null;
  expiry_date: string | null;
  balance: number;
  status: SupplyLotStatus;
};

const expiryWarningDays = 30;

function addDays(date: string, days: number): string {
  const result = new Date(`${date}T00:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

export function lotStatus(expiryDate: string | null, today: string): SupplyLotStatus {
  if (!expiryDate) return "NORMAL";
  if (expiryDate < today) return "EXPIRED";
  if (expiryDate <= addDays(today, expiryWarningDays)) return "EXPIRING";
  return "NORMAL";
}

export function toSupplyLot(lot: SupplyLotSelect, today: string): SupplyLot {
  return {
    id: lot.id,
    lot_number: lot.lot_number,
    expiry_date: lot.expiry_date,
    balance: lot.balance,
    status: lotStatus(lot.expiry_date, today),
  };
}

export type SupplyLotAlert = {
  supply_id: string;
  supply_name: string;
  unit: SupplyUnit;
  lot_id: string;
  lot_number: string | null;
  expiry_date: string;
  balance: number;
};

export type SupplyAlerts = {
  replenish: SupplyItem[];
  expiring_lots: SupplyLotAlert[];
  expired_lots: SupplyLotAlert[];
};

export function stockStatus(balance: number, minStock: number): SupplyStockStatus {
  return balance <= minStock ? "REPLENISH" : "NORMAL";
}

export function toSupplyItem(supply: SupplySelect, balance: number): SupplyItem {
  return {
    id: supply.id,
    name: supply.name,
    category: supply.category,
    unit: supply.unit,
    min_stock: supply.min_stock,
    average_cost: supply.average_cost,
    active: supply.active,
    balance,
    total_value: Math.round(balance * supply.average_cost * 100) / 100,
    status: stockStatus(balance, supply.min_stock),
  };
}