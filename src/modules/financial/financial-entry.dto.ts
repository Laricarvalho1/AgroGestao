import { z } from "zod";
import { FinancialEntry, FinancialEntryType, ReceiptStatus } from "./financial-entry.entity";
import { moneyAmountSchema } from "../shared/money.schema";

export const createFinancialEntrySchema = z.object({
  property_id: z.string().uuid("Propriedade inválida"),
  harvest_id: z.string().uuid().optional().nullable(),
  type: z.enum(["INCOME", "EXPENSE"]).default("EXPENSE"),
  category: z.string().min(2, "Categoria obrigatória").max(100),
  amount: moneyAmountSchema.refine(
    (value) => value > 0,
    "Valor deve ser maior que zero",
  ),
  entry_date: z.coerce.date().optional(),
});

export const receiveFinancialEntrySchema = z.object({
  received_at: z.coerce.date().optional(),
});

export const updateFinancialEntrySchema = createFinancialEntrySchema.partial();

export class CreateFinancialEntryDTO {
  readonly property_id: string;
  readonly harvest_id: string | null;
  readonly type: FinancialEntryType;
  readonly category: string;
  readonly amount: number;
  readonly entry_date: Date;

  constructor(data: z.infer<typeof createFinancialEntrySchema>) {
    this.property_id = data.property_id;
    this.harvest_id = data.harvest_id ?? null;
    this.type = data.type;
    this.category = data.category;
    this.amount = data.amount;
    this.entry_date = data.entry_date ?? new Date();
  }
}

export class ResponseFinancialEntryDTO {
  id: string;
  property_id: string;
  harvest_id: string | null;
  contract_id: string | null;
  receipt_status: ReceiptStatus | null;
  received_at: Date | null;
  type: FinancialEntryType;
  category: string;
  amount: number;
  entry_date: Date;
  created_at: Date;
  updated_at: Date;

  private constructor(entry: FinancialEntry) {
    this.id = entry.id;
    this.property_id = entry.property_id;
    this.harvest_id = entry.harvest_id;
    this.contract_id = entry.contract_id;
    this.receipt_status = entry.receipt_status;
    this.received_at = entry.received_at;
    this.type = entry.type;
    this.category = entry.category;
    this.amount = entry.amount;
    this.entry_date = entry.entry_date;
    this.created_at = entry.created_at;
    this.updated_at = entry.updated_at;
  }

  static fromEntry(entry: FinancialEntry): ResponseFinancialEntryDTO {
    return new ResponseFinancialEntryDTO(entry);
  }
}