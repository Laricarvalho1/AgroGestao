import type { SupplyUnit } from "@/db/schema";
import z from "zod";

export type RegisterFieldActivityInput = {
  harvest_id: string;
  equipment_id: string;
  activity_type: string;
  activity_date: string;
  hour_meter: number;
  notes?: string;
  items: { lot_id: string; quantity: number }[];
};

export const registerFieldActivitySchema = z.object({
  harvest_id: z.uuid({ error: "Safra inválida" }),
  equipment_id: z.uuid({ error: "Equipamento inválido" }),
  activity_type: z.string({ error: "Informe a atividade" }).trim().min(1, "Informe a atividade").max(50),
  activity_date: z.iso.date({ error: "Data deve estar no formato AAAA-MM-DD" }),
  hour_meter: z.number({ error: "Informe o horímetro" }).min(0, "Horímetro não pode ser negativo"),
  notes: z.string().trim().max(500).optional().transform((notes) => notes || undefined),
  items: z
    .array(
      z.object({
        lot_id: z.uuid({ error: "Lote inválido" }),
        quantity: z.number({ error: "Informe a quantidade" }).positive("Quantidade deve ser maior que zero"),
      }),
    )
    .default([])
    .refine((items) => new Set(items.map((item) => item.lot_id)).size === items.length, "O mesmo lote aparece mais de uma vez"),
}) satisfies z.ZodType<RegisterFieldActivityInput>;

export type FieldActivityItem = {
  lot_id: string;
  supply_id: string;
  quantity: number;
  unit_cost: number;
  cost: number;
  resulting_balance: number;
};

export type FieldActivity = {
  id: string;
  harvest_id: string;
  equipment_id: string;
  activity_type: string;
  activity_date: string;
  hour_meter: number;
  notes: string | null;
  total_cost: number;
  items: FieldActivityItem[];
};

export type RegisterFieldActivityFailure =
  | { code: "HARVEST_NOT_FOUND" }
  | { code: "HARVEST_NOT_ACTIVE"; details: { status: string } }
  | { code: "EQUIPMENT_NOT_FOUND" }
  | { code: "EQUIPMENT_UNAVAILABLE" }
  | { code: "HOUR_METER_BELOW_CURRENT"; details: { current: number } }
  | { code: "LOT_NOT_FOUND"; details: { lot_id: string } }
  | { code: "SUPPLY_INACTIVE"; details: { supply_id: string } }
  | { code: "EXPIRED_LOT"; details: { lot_number: string | null; expiry_date: string } }
  | {
      code: "INSUFFICIENT_BALANCE";
      details: { lot_number: string | null; available: number; requested: number; unit: SupplyUnit };
    };

const harvestInProgressStatuses = ["Em Andamento", "IN_PROGRESS"];

export function isHarvestInProgress(status: string): boolean {
  return harvestInProgressStatuses.includes(status);
}
