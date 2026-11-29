import { listSupplyMovements } from "@/db/queries";
import { getAuth, hasRole } from "@/lib/auth";
import { supplyMovementFiltersSchema } from "@/modules/supplies/supply";
import { NextRequest, NextResponse } from "next/server";
import z from "zod";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const auth = await getAuth();
  if (!auth) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  if (!hasRole(auth.role, "ADMIN", "FIELD_MANAGER")) return NextResponse.json({ error: "Acesso negado" }, { status: 403 });

  const filters = supplyMovementFiltersSchema.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!filters.success) {
    return NextResponse.json({ error: "Filtro inválido", details: filters.error.flatten() }, { status: 400 });
  }

  const { id } = await params;
  if (!z.uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Insumo não encontrado", code: "NOT_FOUND" }, { status: 404 });
  }

  const result = await listSupplyMovements(id, filters.data);
  if (!result.ok) return NextResponse.json({ error: "Insumo não encontrado", ...result.error }, { status: 404 });

  return NextResponse.json(result.value, { status: 200 });
}
