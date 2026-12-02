import {
  numeric,
  integer,
  date,
  text,
  uniqueIndex,
  pgEnum,
  pgTable,
  timestamp,
  uuid,
  varchar,
  boolean,
  unique,
  check 
} from "drizzle-orm/pg-core";
import { v7 } from "uuid";
import { sql } from "drizzle-orm";

export const role = pgEnum("user_role_enum", [
  "ADMIN",
  "FIELD_MANAGER",
  "OPERATOR",
]);

export const equipmentStatusEnum = pgEnum("equipment_status_enum", [
  "AVAILABLE",
  "UNAVAILABLE",
]);

export const serviceOrderStatusEnum = pgEnum("service_order_status_enum", [
  "OPEN",
  "IN_MAINTENANCE",
  "COMPLETED",
]);

export const financialEntryTypeEnum = pgEnum("financial_entry_type_enum", [
  "INCOME",
  "EXPENSE",
]);

export const supplyCategoryEnum = pgEnum("supply_category_enum", [
  "SEED",
  "FERTILIZER",
  "CROP_PROTECTION" // defensivo
])

export type SupplyCategory = (typeof supplyCategoryEnum.enumValues)[number];

export type SupplySelect = typeof suppliesTable.$inferSelect;

export type SupplyLotSelect = typeof supplyLotsTable.$inferSelect;

export const stockMovementTypeEnum = pgEnum("stock_movement_type_enum", [
  "PURCHASE_IN", // entrada compra
  "FIELD_APPLICATION_OUT", // saída manejo
  "INVENTORY_ADJUSTMENT", // ajuste inventário
  "LOSS_DISPOSAL" // perda descarte
])

export type StockMovementType = (typeof stockMovementTypeEnum.enumValues)[number];

export const supplyUnitEnum = pgEnum("supply_unit_enum", [
  "kg",
  "L",
  "un"
])

export type SupplyUnit = (typeof supplyUnitEnum.enumValues)[number];

export const userTable = pgTable("users", {
  id: uuid().$defaultFn(v7).primaryKey(),
  name: varchar({ length: 255 }).notNull(),
  email: varchar({ length: 255 }).notNull().unique(),
  password_hash: varchar({ length: 255 }).notNull(),
  role: role().notNull(),
  active: boolean().notNull().default(true),
  created_at: timestamp().notNull().defaultNow(),
  updated_at: timestamp().notNull().defaultNow(),
});

export const propertiesTable = pgTable("properties", {
  id: uuid().$defaultFn(v7).primaryKey(),
  name: varchar({ length: 150 }).notNull(),
  location: varchar({ length: 255 }),
  total_area_hectares: numeric({ precision: 10, scale: 2 }).notNull(),
  created_at: timestamp().notNull().defaultNow(),
  updated_at: timestamp().notNull().defaultNow(),
}, (table) => [
  check("properties_total_area_positive", sql`${table.total_area_hectares} > 0`)
]);

export const plotsTable = pgTable("plots", {
  id: uuid().$defaultFn(v7).primaryKey(),
  property_id: uuid()
    .notNull()
    .references(() => propertiesTable.id, { onDelete: "restrict" }),
  name: varchar({ length: 150 }).notNull(),
  area_hectares: numeric({ precision: 10, scale: 2 }).notNull(),
  created_at: timestamp().notNull().defaultNow(),
  updated_at: timestamp().notNull().defaultNow(),
}, (table) => [
  check("plots_area_positive", sql`${table.area_hectares} > 0`)
]);

export const cropsTable = pgTable("crops", {
  id: uuid().$defaultFn(v7).primaryKey(),
  name: varchar({ length: 150 }).notNull(),
  created_at: timestamp().notNull().defaultNow(),
  updated_at: timestamp().notNull().defaultNow(),
});

export const harvestsTable = pgTable("harvests", {
  id: uuid().$defaultFn(v7).primaryKey(),
  plot_id: uuid()
    .notNull()
    .references(() => plotsTable.id, { onDelete: "restrict" }),
  crop_id: uuid()
    .notNull()
    .references(() => cropsTable.id, { onDelete: "restrict" }),
  start_date: timestamp().notNull(),
  end_date: timestamp(),
  expected_yield: numeric({ precision: 10, scale: 2 }),
  status: varchar({ length: 30 }).notNull(),
  created_at: timestamp().notNull().defaultNow(),
  updated_at: timestamp().notNull().defaultNow(),
});

export const equipmentsTable = pgTable("equipments", {
  id: uuid().$defaultFn(v7).primaryKey(),
  property_id: uuid()
    .notNull()
    .references(() => propertiesTable.id, { onDelete: "restrict" }),
  identification: varchar({ length: 100 }).notNull(),
  current_hour_meter: numeric({ precision: 10, scale: 2 })
    .notNull()
    .default("0.00"),
  status: equipmentStatusEnum().notNull().default("AVAILABLE"),
  // Campos de cadastro de Equipamento da Dupla 3
  brand: varchar({ length: 100 }).notNull(),
  model: varchar({ length: 100 }).notNull(),
  manufacture_year: integer().notNull(),
  category: varchar({ length: 100 }).notNull(),
  maintenance_interval: numeric({ precision: 10, scale: 2 }).notNull(),
  created_at: timestamp().notNull().defaultNow(),
  updated_at: timestamp().notNull().defaultNow(),
}, (table) => [
  uniqueIndex("equipments_identification_property_unique").on(table.identification, table.property_id),
]);

export const serviceOrdersTable = pgTable("service_orders", {
  id: uuid().$defaultFn(v7).primaryKey(),
  equipment_id: uuid()
    .notNull()
    .references(() => equipmentsTable.id, { onDelete: "restrict" }),
  maintenance_type: varchar({ length: 20, enum: ["PREVENTIVE", "CORRECTIVE"] }).notNull(),
  hour_meter: numeric({ precision: 10, scale: 2 }).notNull(),
  description: text().notNull(),
  parts_cost: numeric({ precision: 10, scale: 2 }).notNull().default("0.00"),
  labor_cost: numeric({ precision: 10, scale: 2 }).notNull().default("0.00"),
  status: serviceOrderStatusEnum().notNull().default("OPEN"),
  created_at: timestamp().notNull().defaultNow(),
  updated_at: timestamp().notNull().defaultNow(),
});

export const financialEntriesTable = pgTable("financial_entries", {
  id: uuid().$defaultFn(v7).primaryKey(),
  property_id: uuid()
    .notNull()
    .references(() => propertiesTable.id, { onDelete: "restrict" }),
  harvest_id: uuid().references(() => harvestsTable.id, {
    onDelete: "set null",
  }),
  contract_id: uuid().unique().references(() => salesContractsTable.id, {onDelete: "restrict"}),
  type: financialEntryTypeEnum().notNull(),
  category: varchar({ length: 100 }).notNull(),
  amount: numeric({ precision: 10, scale: 2 }).notNull(),
  entry_date: timestamp().notNull().defaultNow(),
  // RF-090: situação da receita vinculada a contrato (nula nos demais lançamentos)
  receipt_status: varchar({ length: 20, enum: ["TO_RECEIVE", "RECEIVED"] }),
  received_at: timestamp(),
  created_at: timestamp().notNull().defaultNow(),
  updated_at: timestamp().notNull().defaultNow(),
});

export const harvestRecordsTable = pgTable("harvest_records", {
  id: uuid().$defaultFn(v7).primaryKey(),
  harvest_id: uuid()
    .notNull()
    .references(() => harvestsTable.id, { onDelete: "restrict" }),
  volume_harvested: numeric({ precision: 10, scale: 2 }).notNull(),
  unit: varchar({ length: 20 }).notNull(), // 'sc' ou 't'
  weighing_ticket: varchar({ length: 100 }).notNull().unique(),
  storage_destination: varchar({ length: 150 }).notNull(),
  harvest_date: timestamp().notNull().defaultNow(),
  created_at: timestamp().notNull().defaultNow(),
  updated_at: timestamp().notNull().defaultNow(),
});

export const suppliesTable = pgTable("supplies", {
  id: uuid().$defaultFn(v7).primaryKey(),
  name: varchar({ length: 150 }).notNull(),
  category: supplyCategoryEnum().notNull(),
  unit: supplyUnitEnum().notNull(),
  min_stock: numeric({ precision: 10, scale: 2, mode: "number" }).notNull().default(0),
  average_cost: numeric({ precision: 14, scale: 4, mode: "number" }).notNull().default(0),
  active: boolean().notNull().default(true),
  created_at: timestamp().notNull().defaultNow(),
  updated_at: timestamp().notNull().defaultNow(),
}, (t) => [
  uniqueIndex("supplies_category_name_unique").on(t.category, sql`lower(${t.name})`)
])

export const supplyLotsTable = pgTable("supply_lots", {
  id: uuid().$defaultFn(v7).primaryKey(),
  supply_id: uuid()
    .notNull()  
    .references(() => suppliesTable.id, { onDelete: "restrict" }),
  lot_number: varchar({ length: 50 }),
  expiry_date: date(),
  balance: numeric({ precision: 10, scale: 2, mode: "number" }).notNull().default(0),
  created_at: timestamp().notNull().defaultNow(),
  updated_at: timestamp().notNull().defaultNow(),
}, (t) => [
  unique().on(t.supply_id, t.lot_number).nullsNotDistinct(),
  check("balance_non_negative", sql`${t.balance} >= 0`)
])

export const fieldActivitiesTable = pgTable("field_activities", {
  id: uuid().$defaultFn(v7).primaryKey(),
  harvest_id: uuid()
    .notNull()
    .references(() => harvestsTable.id, { onDelete: "restrict" }),
  equipment_id: uuid()
    .notNull()
    .references(() => equipmentsTable.id, { onDelete: "restrict" }),
  user_id: uuid()
    .notNull()
    .references(() => userTable.id, { onDelete: "restrict" }),
  activity_type: varchar({ length: 50 }).notNull(),
  activity_date: date().notNull(),
  hour_meter: numeric({ precision: 10, scale: 2, mode: "number" }).notNull(),
  notes: varchar({ length: 500 }),
  created_at: timestamp().notNull().defaultNow(),
});

export const stockMovementsTable = pgTable("stock_movements", {
  id: uuid().$defaultFn(v7).primaryKey(),
  lot_id: uuid()
    .notNull()
    .references(() => supplyLotsTable.id, { onDelete: "restrict" }),
  user_id: uuid()
    .notNull()
    .references(() => userTable.id, { onDelete: "restrict" }),
  type: stockMovementTypeEnum().notNull(),
  quantity: numeric({ precision: 10, scale: 2, mode: "number" }).notNull(),
  resulting_balance: numeric({ precision: 10, scale: 2, mode: "number" }).notNull(),
  unit_cost: numeric({ precision: 14, scale: 4, mode: "number" }).notNull(),
  movement_date: date().notNull().defaultNow(),
  created_at: timestamp().notNull().defaultNow(),
  reason: varchar({ length: 255 }),
  harvest_id: uuid().references(() => harvestsTable.id, { onDelete: "restrict" }),
  field_activity_id: uuid().references(() => fieldActivitiesTable.id, { onDelete: "restrict" }),
})

export const salesContractsTable = pgTable("sales_contracts", {
  id: uuid().$defaultFn(v7).primaryKey(),
  buyer: varchar({ length: 150 }).notNull(),
  total_amount: numeric({ precision: 10, scale: 2 }).notNull(),
  harvest_id: uuid().notNull().references(() => harvestsTable.id, { onDelete: "restrict" }),
  property_id: uuid().notNull().references(() => propertiesTable.id, { onDelete: "restrict" }),
  status: varchar({ length: 20, enum: ["PENDING", "CONFIRMED", "CANCELLED"] }).notNull().default("PENDING"),
  quantity: numeric({ precision: 14, scale: 3 }).notNull(),
  unit_price: numeric({ precision: 14, scale: 4 }).notNull(),
  unit: varchar({ length: 20 }).notNull(),
  contract_date: date({ mode: "string" }).notNull(),
  payment_terms: varchar({ length: 100 }).notNull(),
  tax_id: varchar({ length: 18 }),
  contact: varchar({ length: 150 }),
  cancellation_reason: text(),
});

export const purchaseOrderStatusEnum = pgEnum("purchase_order_status_enum", [
  "PENDING",
  "APPROVED",
  "RECEIVED",
  "CANCELLED",
]);

export type PurchaseOrderStatus =
  (typeof purchaseOrderStatusEnum.enumValues)[number];

export const suppliersTable = pgTable(
  "suppliers",
  {
    id: uuid().$defaultFn(v7).primaryKey(),
    name: varchar({ length: 150 }).notNull(),
    document: varchar({ length: 14 }).notNull(), // CPF (11) ou CNPJ (14) apenas dígitos
    phone: varchar({ length: 30 }).notNull(),
    email: varchar({ length: 150 }),
    contact_name: varchar({ length: 120 }),
    address: varchar({ length: 255 }),
    active: boolean().notNull().default(true),
    created_at: timestamp().notNull().defaultNow(),
    updated_at: timestamp().notNull().defaultNow(),
  },
  (t) => [uniqueIndex("suppliers_document_unique").on(t.document)],
);

export const purchaseOrdersTable = pgTable("purchase_orders", {
  id: uuid().$defaultFn(v7).primaryKey(),
  order_number: varchar({ length: 30 }).notNull().unique(),
  supplier_id: uuid()
    .notNull()
    .references(() => suppliersTable.id, { onDelete: "restrict" }),
  created_by: uuid()
    .notNull()
    .references(() => userTable.id, { onDelete: "restrict" }),
  status: purchaseOrderStatusEnum().notNull().default("PENDING"),
  order_date: date({ mode: "string" }).notNull(),
  expected_delivery_date: date({ mode: "string" }),
  items_subtotal: numeric({ precision: 12, scale: 2, mode: "number" })
    .notNull()
    .default(0),
  additional_cost: numeric({ precision: 12, scale: 2, mode: "number" })
    .notNull()
    .default(0),
  discount_amount: numeric({ precision: 12, scale: 2, mode: "number" })
    .notNull()
    .default(0),
  total_amount: numeric({ precision: 12, scale: 2, mode: "number" })
    .notNull()
    .default(0),
  notes: text(),
  cancellation_reason: text(),
  approved_at: timestamp(),
  received_at: timestamp(),
  cancelled_at: timestamp(),
  created_at: timestamp().notNull().defaultNow(),
  updated_at: timestamp().notNull().defaultNow(),
});

export const purchaseOrderItemsTable = pgTable(
  "purchase_order_items",
  {
    id: uuid().$defaultFn(v7).primaryKey(),
    purchase_order_id: uuid()
      .notNull()
      .references(() => purchaseOrdersTable.id, { onDelete: "cascade" }),
    supply_id: uuid()
      .notNull()
      .references(() => suppliesTable.id, { onDelete: "restrict" }),
    quantity: numeric({ precision: 10, scale: 2, mode: "number" }).notNull(),
    unit_price: numeric({ precision: 14, scale: 4, mode: "number" }).notNull(),
    total_price: numeric({ precision: 12, scale: 2, mode: "number" }).notNull(),
    lot_number: varchar({ length: 50 }),
    expiry_date: date({ mode: "string" }),
  },
  (t) => [
    check("po_item_quantity_positive", sql`${t.quantity} > 0`),
    check("po_item_unit_price_positive", sql`${t.unit_price} > 0`),
  ],
);
