import { deleteFinancialEntry, updateFinancialEntry } from "@/db/queries";
import { requireAdmin } from "@/lib/auth";
import { isUUID } from "@/lib/uuid";
import {
  ResponseFinancialEntryDTO,
  updateFinancialEntrySchema,
} from "@/modules/financial/financial-entry.dto";
import { FinancialEntry } from "@/modules/financial/financial-entry.entity";
import { HARVEST_FINANCIAL_LOCK_MESSAGE } from "@/modules/financial/harvest-lock";
import { NextRequest, NextResponse } from "next/server";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const admin = await requireAdmin();
  if (!admin)
    return NextResponse.json({ error: "Acesso negado" }, { status: 403 });

  const { id } = await params;
  if (!isUUID(id)) {
    return NextResponse.json({ error: "ID inválido" }, { status: 400 });
  }

  const body = await req.json();
  const parsed = updateFinancialEntrySchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Dados inválidos", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  try {
    const updatedRow = await updateFinancialEntry(id, parsed.data);
    const entity = FinancialEntry.fromDB(updatedRow);
    if (!entity) {
      return NextResponse.json(
        { error: "Lançamento não encontrado" },
        { status: 404 },
      );
    }

    return NextResponse.json(ResponseFinancialEntryDTO.fromEntry(entity), {
      status: 200,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "HARVEST_LOCKED") {
      return NextResponse.json(
        { error: HARVEST_FINANCIAL_LOCK_MESSAGE },
        { status: 422 },
      );
    }
    if (message === "HARVEST_NOT_FOUND") {
      return NextResponse.json(
        { error: "Safra não encontrada." },
        { status: 404 },
      );
    }
    throw error;
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const admin = await requireAdmin();
  if (!admin)
    return NextResponse.json({ error: "Acesso negado" }, { status: 403 });

  const { id } = await params;
  if (!isUUID(id)) {
    return NextResponse.json({ error: "ID inválido" }, { status: 400 });
  }

  try {
    const removed = await deleteFinancialEntry(id);
    if (!removed) {
      return NextResponse.json(
        { error: "Lançamento não encontrado" },
        { status: 404 },
      );
    }

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "HARVEST_LOCKED") {
      return NextResponse.json(
        { error: HARVEST_FINANCIAL_LOCK_MESSAGE },
        { status: 422 },
      );
    }
    throw error;
  }
}