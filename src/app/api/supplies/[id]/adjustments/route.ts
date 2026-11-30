import { adjustSupplyStock } from "@/db/queries";
import { getAuth, hasRole } from "@/lib/auth";
import { AdjustSupplyStockFailure, adjustSupplyStockSchema, insufficientBalanceMessage } from "@/modules/supplies/supply";
import { NextRequest, NextResponse } from "next/server";
import z from "zod";

function failureResponse(failure: AdjustSupplyStockFailure): NextResponse {
  switch (failure.code) {
    case "NOT_FOUND":
      return NextResponse.json({ error: "Insumo não encontrado", ...failure }, { status: 404 });
    case "LOT_NOT_FOUND":
      return NextResponse.json({ error: "Lote não encontrado neste insumo", ...failure }, { status: 404 });
    case "SUPPLY_INACTIVE":
      return NextResponse.json({ error: "Insumo inativo não recebe ajustes", ...failure }, { status: 409 });
    case "INSUFFICIENT_BALANCE":
      return NextResponse.json({ error: insufficientBalanceMessage(failure.details), ...failure }, { status: 409 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const auth = await getAuth();
  if (!auth) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  if (!hasRole(auth.role, "ADMIN", "FIELD_MANAGER")) return NextResponse.json({ error: "Acesso negado" }, { status: 403 });

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Corpo da requisição não é um JSON válido" }, { status: 400 });
  }

  const parsed = adjustSupplyStockSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Dados inválidos", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { id } = await params;
  if (!z.uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Insumo não encontrado", code: "NOT_FOUND" }, { status: 404 });
  }

  const result = await adjustSupplyStock(id, auth.id, parsed.data);
  if (!result.ok) return failureResponse(result.error);

  return NextResponse.json(result.value, { status: 201 });
}
