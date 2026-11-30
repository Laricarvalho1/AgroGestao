import {
  and,
  desc,
  eq,
  gte,
  isNull,
  lte,
  ne,
  or,
  sql,
} from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db, Executor } from "@/db/db";
import {
  cropsTable,
  harvestsTable,
  plotsTable,
  propertiesTable,
} from "@/db/schema";

const areaSchema = z
  .number()
  .finite()
  .positive()
  .max(99_999_999.99)
  .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-8);

const nameSchema = z.string().trim().min(1).max(150);

export const createPropertySchema = z.object({
  name: nameSchema,
  location: z.string().trim().max(255).nullable().optional(),
  total_area_hectares: areaSchema,
});

export const updatePropertySchema = createPropertySchema
  .partial()
  .refine((value) => Object.keys(value).length > 0);

export const createPlotSchema = z.object({
  property_id: z.uuid(),
  name: nameSchema,
  area_hectares: areaSchema,
});

export const updatePlotSchema = createPlotSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0);

export const createCropSchema = z.object({
  name: nameSchema,
});

export const updateCropSchema = createCropSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0);

const dateOnlySchema = z.string().refine((value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
});

const expectedYieldSchema = z
  .number()
  .finite()
  .min(0)
  .max(99_999_999.99)
  .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-8)
  .nullable()
  .optional();

const harvestFields = {
  plot_id: z.uuid(),
  crop_id: z.uuid(),
  start_date: dateOnlySchema,
  end_date: dateOnlySchema.nullable().optional(),
  expected_yield: expectedYieldSchema,
};

export const createHarvestSchema = z
  .object(harvestFields)
  .refine(
    (value) =>
      value.end_date == null ||
      new Date(`${value.start_date}T00:00:00.000Z`) <=
        new Date(`${value.end_date}T00:00:00.000Z`),
    { path: ["end_date"], message: "A data final deve ser posterior ou igual à inicial" },
  );

export const updateHarvestSchema = z
  .object({
    plot_id: harvestFields.plot_id.optional(),
    crop_id: harvestFields.crop_id.optional(),
    start_date: harvestFields.start_date.optional(),
    end_date: harvestFields.end_date,
    expected_yield: harvestFields.expected_yield,
    status: z.enum(["PLANNING", "IN_PROGRESS", "COMPLETED", "CANCELED"]).optional(),
  })
  .refine((value) => Object.keys(value).length > 0)
  .refine(
    (value) =>
      value.start_date === undefined ||
      value.end_date == null ||
      new Date(`${value.start_date}T00:00:00.000Z`) <=
        new Date(`${value.end_date}T00:00:00.000Z`),
    { path: ["end_date"], message: "A data final deve ser posterior ou igual à inicial" },
  );

export type CreatePropertyInput = z.infer<typeof createPropertySchema>;
export type UpdatePropertyInput = z.infer<typeof updatePropertySchema>;
export type CreatePlotInput = z.infer<typeof createPlotSchema>;
export type UpdatePlotInput = z.infer<typeof updatePlotSchema>;
export type CreateCropInput = z.infer<typeof createCropSchema>;
export type UpdateCropInput = z.infer<typeof updateCropSchema>;
export type CreateHarvestInput = z.infer<typeof createHarvestSchema>;
export type UpdateHarvestInput = z.infer<typeof updateHarvestSchema>;

export type TerritoryErrorCode =
  | "PROPERTY_NOT_FOUND"
  | "PLOT_NOT_FOUND"
  | "CROP_NOT_FOUND"
  | "HARVEST_NOT_FOUND"
  | "AREA_EXCEEDS_PROPERTY"
  | "HARVEST_DATE_RANGE_INVALID"
  | "HARVEST_DATE_OVERLAP"
  | "HARVEST_STATUS_TRANSITION_INVALID"
  | "HARVEST_ALREADY_IN_PROGRESS";

export class TerritoryError extends Error {
  constructor(readonly code: TerritoryErrorCode) {
    super(code);
  }
}

function toDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

async function getPlotAreaTotal(exec: Executor, propertyId: string): Promise<number> {
  const [row] = await exec
    .select({
      area: sql<string>`coalesce(sum(${plotsTable.area_hectares}), 0)`,
    })
    .from(plotsTable)
    .where(eq(plotsTable.property_id, propertyId));
  return Number(row.area);
}

async function lockProperties(exec: Executor, propertyIds: string[]) {
  const locked = new Map<string, (typeof propertiesTable.$inferSelect)>();
  for (const id of [...new Set(propertyIds)].sort()) {
    const [property] = await exec
      .select()
      .from(propertiesTable)
      .where(eq(propertiesTable.id, id))
      .for("update");
    if (!property) throw new TerritoryError("PROPERTY_NOT_FOUND");
    locked.set(id, property);
  }
  return locked;
}

export async function listProperties() {
  return db.select().from(propertiesTable).orderBy(propertiesTable.name);
}

export async function getProperty(id: string) {
  const [property] = await db
    .select()
    .from(propertiesTable)
    .where(eq(propertiesTable.id, id));
  if (!property) throw new TerritoryError("PROPERTY_NOT_FOUND");
  return property;
}

export async function createProperty(input: CreatePropertyInput) {
  const [property] = await db
    .insert(propertiesTable)
    .values({
      name: input.name,
      location: input.location ?? null,
      total_area_hectares: input.total_area_hectares.toFixed(2),
    })
    .returning();
  return property;
}

export async function updateProperty(id: string, changes: UpdatePropertyInput) {
  return db.transaction(async (tx) => {
    const [current] = await tx
      .select()
      .from(propertiesTable)
      .where(eq(propertiesTable.id, id))
      .for("update");
    if (!current) throw new TerritoryError("PROPERTY_NOT_FOUND");

    if (changes.total_area_hectares !== undefined) {
      const plotsArea = await getPlotAreaTotal(tx, id);
      if (
        Math.round(plotsArea * 100) >
        Math.round(changes.total_area_hectares * 100)
      ) {
        throw new TerritoryError("AREA_EXCEEDS_PROPERTY");
      }
    }

    const [property] = await tx
      .update(propertiesTable)
      .set({
        ...changes,
        total_area_hectares: changes.total_area_hectares?.toFixed(2),
        updated_at: new Date(),
      })
      .where(eq(propertiesTable.id, id))
      .returning();
    return property;
  });
}

export async function deleteProperty(id: string) {
  return db.transaction(async (tx) => {
    const [property] = await tx
      .select({ id: propertiesTable.id })
      .from(propertiesTable)
      .where(eq(propertiesTable.id, id))
      .for("update");
    if (!property) throw new TerritoryError("PROPERTY_NOT_FOUND");
    await tx.delete(propertiesTable).where(eq(propertiesTable.id, id));
  });
}

export async function listPlots() {
  return db
    .select()
    .from(plotsTable)
    .orderBy(plotsTable.name);
}

export async function getPlot(id: string) {
  const [plot] = await db.select().from(plotsTable).where(eq(plotsTable.id, id));
  if (!plot) throw new TerritoryError("PLOT_NOT_FOUND");
  return plot;
}

export async function createPlot(input: CreatePlotInput) {
  return db.transaction(async (tx) => {
    const properties = await lockProperties(tx, [input.property_id]);
    const property = properties.get(input.property_id);
    if (!property) throw new TerritoryError("PROPERTY_NOT_FOUND");
    const existingArea = await getPlotAreaTotal(tx, input.property_id);
    if (
      Math.round((existingArea + input.area_hectares) * 100) >
      Math.round(Number(property.total_area_hectares) * 100)
    ) {
      throw new TerritoryError("AREA_EXCEEDS_PROPERTY");
    }

    const [plot] = await tx
      .insert(plotsTable)
      .values({ ...input, area_hectares: input.area_hectares.toFixed(2) })
      .returning();
    return plot;
  });
}

export async function updatePlot(id: string, changes: UpdatePlotInput) {
  return db.transaction(async (tx) => {
    const [current] = await tx
      .select()
      .from(plotsTable)
      .where(eq(plotsTable.id, id))
      .for("update");
    if (!current) throw new TerritoryError("PLOT_NOT_FOUND");

    const propertyId = changes.property_id ?? current.property_id;
    const properties = await lockProperties(tx, [current.property_id, propertyId]);
    const property = properties.get(propertyId);
    if (!property) throw new TerritoryError("PROPERTY_NOT_FOUND");
    const area = changes.area_hectares ?? Number(current.area_hectares);
    const [row] = await tx
      .select({
        area: sql<string>`coalesce(sum(${plotsTable.area_hectares}), 0)`,
      })
      .from(plotsTable)
      .where(
        and(
          eq(plotsTable.property_id, propertyId),
          ne(plotsTable.id, id),
        ),
      );
    if (
      Math.round((Number(row.area) + area) * 100) >
      Math.round(Number(property.total_area_hectares) * 100)
    ) {
      throw new TerritoryError("AREA_EXCEEDS_PROPERTY");
    }

    const [plot] = await tx
      .update(plotsTable)
      .set({
        ...changes,
        area_hectares: changes.area_hectares?.toFixed(2),
        updated_at: new Date(),
      })
      .where(eq(plotsTable.id, id))
      .returning();
    return plot;
  });
}

export async function deletePlot(id: string) {
  return db.transaction(async (tx) => {
    const [plot] = await tx
      .select()
      .from(plotsTable)
      .where(eq(plotsTable.id, id))
      .for("update");
    if (!plot) throw new TerritoryError("PLOT_NOT_FOUND");
    await lockProperties(tx, [plot.property_id]);
    await tx.delete(plotsTable).where(eq(plotsTable.id, id));
  });
}

export async function listCrops() {
  return db.select().from(cropsTable).orderBy(cropsTable.name);
}

export async function getCrop(id: string) {
  const [crop] = await db.select().from(cropsTable).where(eq(cropsTable.id, id));
  if (!crop) throw new TerritoryError("CROP_NOT_FOUND");
  return crop;
}

export async function createCrop(input: CreateCropInput) {
  const [crop] = await db.insert(cropsTable).values(input).returning();
  return crop;
}

export async function updateCrop(id: string, changes: UpdateCropInput) {
  const [crop] = await db
    .update(cropsTable)
    .set({ ...changes, updated_at: new Date() })
    .where(eq(cropsTable.id, id))
    .returning();
  if (!crop) throw new TerritoryError("CROP_NOT_FOUND");
  return crop;
}

export async function deleteCrop(id: string) {
  const [crop] = await db
    .delete(cropsTable)
    .where(eq(cropsTable.id, id))
    .returning({ id: cropsTable.id });
  if (!crop) throw new TerritoryError("CROP_NOT_FOUND");
}

async function lockPlots(exec: Executor, plotIds: string[]): Promise<void> {
  for (const id of [...new Set(plotIds)].sort()) {
    const [plot] = await exec
      .select({ id: plotsTable.id })
      .from(plotsTable)
      .where(eq(plotsTable.id, id))
      .for("update");
    if (!plot) throw new TerritoryError("PLOT_NOT_FOUND");
  }
}

async function ensureNoHarvestOverlap(
  exec: Executor,
  plotId: string,
  startDate: Date,
  endDate: Date | null,
  excludeHarvestId?: string,
): Promise<void> {
  const conditions = [
    eq(harvestsTable.plot_id, plotId),
    endDate ? lte(harvestsTable.start_date, endDate) : undefined,
    or(isNull(harvestsTable.end_date), gte(harvestsTable.end_date, startDate)),
    excludeHarvestId ? ne(harvestsTable.id, excludeHarvestId) : undefined,
  ];
  const [overlap] = await exec
    .select({ id: harvestsTable.id })
    .from(harvestsTable)
    .where(and(...conditions))
    .limit(1);
  if (overlap) throw new TerritoryError("HARVEST_DATE_OVERLAP");
}

export async function listHarvests() {
  return db.select().from(harvestsTable).orderBy(desc(harvestsTable.start_date));
}

export async function getHarvest(id: string) {
  const [harvest] = await db
    .select()
    .from(harvestsTable)
    .where(eq(harvestsTable.id, id));
  if (!harvest) throw new TerritoryError("HARVEST_NOT_FOUND");
  return harvest;
}

export async function createHarvest(input: CreateHarvestInput) {
  return db.transaction(async (tx) => {
    const startDate = toDate(input.start_date);
    const endDate = input.end_date ? toDate(input.end_date) : null;
    if (endDate && startDate > endDate) {
      throw new TerritoryError("HARVEST_DATE_RANGE_INVALID");
    }

    await lockPlots(tx, [input.plot_id]);
    const [crop] = await tx
      .select({ id: cropsTable.id })
      .from(cropsTable)
      .where(eq(cropsTable.id, input.crop_id));
    if (!crop) throw new TerritoryError("CROP_NOT_FOUND");

    await ensureNoHarvestOverlap(tx, input.plot_id, startDate, endDate);
    const [harvest] = await tx
      .insert(harvestsTable)
      .values({
        plot_id: input.plot_id,
        crop_id: input.crop_id,
        start_date: startDate,
        end_date: endDate,
        expected_yield: input.expected_yield?.toFixed(2) ?? null,
        status: "PLANNING",
      })
      .returning();
    return harvest;
  });
}

export async function updateHarvest(id: string, changes: UpdateHarvestInput) {
  return db.transaction(async (tx) => {
    const [current] = await tx
      .select()
      .from(harvestsTable)
      .where(eq(harvestsTable.id, id))
      .for("update");
    if (!current) throw new TerritoryError("HARVEST_NOT_FOUND");

    if (changes.status && changes.status !== current.status) {
      const allowedTransitions: Record<string, readonly string[]> = {
        PLANNING: ["IN_PROGRESS", "CANCELED"],
        IN_PROGRESS: ["COMPLETED", "CANCELED"],
        COMPLETED: ["IN_PROGRESS"],
        CANCELED: [],
      };
      if (!allowedTransitions[current.status]?.includes(changes.status)) {
        throw new TerritoryError("HARVEST_STATUS_TRANSITION_INVALID");
      }
    }

    const plotId = changes.plot_id ?? current.plot_id;
    await lockPlots(tx, [current.plot_id, plotId]);

    const [crop] = await tx
      .select({ id: cropsTable.id })
      .from(cropsTable)
      .where(eq(cropsTable.id, changes.crop_id ?? current.crop_id));
    if (!crop) throw new TerritoryError("CROP_NOT_FOUND");

    const startDate = changes.start_date
      ? toDate(changes.start_date)
      : current.start_date;
    const endDate =
      changes.end_date === undefined
        ? current.end_date
        : changes.end_date
          ? toDate(changes.end_date)
          : null;
    if (endDate && startDate > endDate) {
      throw new TerritoryError("HARVEST_DATE_RANGE_INVALID");
    }

    if (changes.status === "IN_PROGRESS") {
      const [activeHarvest] = await tx
        .select({ id: harvestsTable.id })
        .from(harvestsTable)
        .where(
          and(
            eq(harvestsTable.plot_id, plotId),
            eq(harvestsTable.status, "IN_PROGRESS"),
            ne(harvestsTable.id, id),
          ),
        )
        .limit(1);
      if (activeHarvest) throw new TerritoryError("HARVEST_ALREADY_IN_PROGRESS");
    }

    await ensureNoHarvestOverlap(tx, plotId, startDate, endDate, id);
    const [harvest] = await tx
      .update(harvestsTable)
      .set({
        ...changes,
        plot_id: plotId,
        start_date: startDate,
        end_date: endDate,
        expected_yield:
          changes.expected_yield === undefined
            ? undefined
            : changes.expected_yield?.toFixed(2) ?? null,
        updated_at: new Date(),
      })
      .where(eq(harvestsTable.id, id))
      .returning();
    return harvest;
  });
}

export async function deleteHarvest(id: string) {
  const [harvest] = await db
    .delete(harvestsTable)
    .where(eq(harvestsTable.id, id))
    .returning({ id: harvestsTable.id });
  if (!harvest) throw new TerritoryError("HARVEST_NOT_FOUND");
}

export function territoryErrorResponse(error: unknown) {
  const knownErrors: Record<TerritoryErrorCode, { message: string; status: number }> = {
    PROPERTY_NOT_FOUND: { message: "Propriedade não encontrada", status: 404 },
    PLOT_NOT_FOUND: { message: "Talhão não encontrado", status: 404 },
    CROP_NOT_FOUND: { message: "Cultura não encontrada", status: 404 },
    HARVEST_NOT_FOUND: { message: "Safra não encontrada", status: 404 },
    AREA_EXCEEDS_PROPERTY: {
      message: "A área total dos talhões excede a área da propriedade",
      status: 409,
    },
    HARVEST_DATE_RANGE_INVALID: {
      message: "A data final deve ser posterior ou igual à inicial",
      status: 400,
    },
    HARVEST_DATE_OVERLAP: {
      message: "Já existe uma safra com datas sobrepostas neste talhão",
      status: 409,
    },
    HARVEST_STATUS_TRANSITION_INVALID: {
      message: "Esta mudança de status não é permitida",
      status: 409,
    },
    HARVEST_ALREADY_IN_PROGRESS: {
      message: "O talhão já tem outra safra em andamento",
      status: 409,
    },
  };

  if (error instanceof TerritoryError) {
    const response = knownErrors[error.code];
    return NextResponse.json(
      { error: response.message, code: error.code },
      { status: response.status },
    );
  }

  const databaseError =
    error instanceof Error && error.cause && typeof error.cause === "object"
      ? error.cause
      : error;
  if (databaseError && typeof databaseError === "object" && "code" in databaseError) {
    if (databaseError.code === "23503") {
      return NextResponse.json(
        { error: "O registro está vinculado a outros dados", code: "RECORD_IN_USE" },
        { status: 409 },
      );
    }
    if (databaseError.code === "23505") {
      return NextResponse.json(
        { error: "Já existe um registro com esses dados", code: "DUPLICATE" },
        { status: 409 },
      );
    }
  }

  console.error(error);
  return NextResponse.json(
    { error: "Erro interno no servidor", code: "INTERNAL_ERROR" },
    { status: 500 },
  );
}
