import { createSupplyEntry } from "@/db/queries";
import { getAuth, hasRole } from "@/lib/auth";
import { createSupplyEntrySchema, localDate } from "@/modules/supplies/supply";
import { NextRequest, NextResponse } from "next/server";
import z from "zod";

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

  const parsed = createSupplyEntrySchema.safeParse(body);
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

  const result = await createSupplyEntry(id, auth.id, parsed.data, localDate());
  if (!result.ok) {
    const code = result.code;
    switch (code) {
      case "NOT_FOUND":
        return NextResponse.json({ error: "Insumo não encontrado", code }, { status: 404 });
      case "SUPPLY_INACTIVE":
        return NextResponse.json({ error: "Insumo inativo não recebe entradas", code }, { status: 409 });
      case "LOT_REQUIRED":
        return NextResponse.json({ error: "Defensivos exigem número de lote e validade", code }, { status: 400 });
      case "EXPIRY_REQUIRES_LOT":
        return NextResponse.json({ error: "Informe o número do lote para registrar a validade", code }, { status: 400 });
      case "EXPIRED_LOT":
        return NextResponse.json({ error: "Lote vencido não pode dar entrada no estoque", code }, { status: 400 });
      case "LOT_EXPIRY_MISMATCH":
        return NextResponse.json({ error: "Esse lote já está cadastrado com outra validade", code }, { status: 409 });
    }
  }

  return NextResponse.json(result.value, { status: 201 });
}
