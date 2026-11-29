import { registerFieldActivity } from "@/db/queries";
import { getAuth, hasRole } from "@/lib/auth";
import { RegisterFieldActivityFailure, registerFieldActivitySchema } from "@/modules/field-activities/field-activity";
import { localDate } from "@/modules/supplies/supply";
import { NextRequest, NextResponse } from "next/server";

function failureResponse(failure: RegisterFieldActivityFailure): NextResponse {
  switch (failure.code) {
    case "HARVEST_NOT_FOUND":
      return NextResponse.json({ error: "Safra não encontrada", ...failure }, { status: 404 });
    case "HARVEST_NOT_ACTIVE":
      return NextResponse.json(
        { error: `Só é possível registrar manejo em safra em andamento (status atual: ${failure.details.status})`, ...failure },
        { status: 409 },
      );
    case "EQUIPMENT_NOT_FOUND":
      return NextResponse.json({ error: "Equipamento não encontrado", ...failure }, { status: 404 });
    case "EQUIPMENT_UNAVAILABLE":
      return NextResponse.json({ error: "Equipamento indisponível: há uma ordem de serviço aberta", ...failure }, { status: 409 });
    case "HOUR_METER_BELOW_CURRENT":
      return NextResponse.json(
        { error: `Horímetro menor que a última leitura do equipamento (${failure.details.current.toLocaleString("pt-BR")} h)`, ...failure },
        { status: 422 },
      );
    case "LOT_NOT_FOUND":
      return NextResponse.json({ error: "Lote não encontrado", ...failure }, { status: 404 });
    case "SUPPLY_INACTIVE":
      return NextResponse.json({ error: "Insumo inativo não pode ser aplicado", ...failure }, { status: 409 });
    case "EXPIRED_LOT":
      return NextResponse.json(
        { error: `Lote ${failure.details.lot_number ?? "sem número"} vencido em ${failure.details.expiry_date.split("-").reverse().join("/")}`, ...failure },
        { status: 409 },
      );
    case "INSUFFICIENT_BALANCE":
      return NextResponse.json(
        {
          error: `Saldo insuficiente no lote ${failure.details.lot_number ?? "sem número"}: disponível ${failure.details.available.toLocaleString("pt-BR")} ${failure.details.unit}`,
          ...failure,
        },
        { status: 409 },
      );
  }
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const auth = await getAuth();
  if (!auth) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  if (!hasRole(auth.role, "OPERATOR", "FIELD_MANAGER")) return NextResponse.json({ error: "Acesso negado" }, { status: 403 });

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Corpo da requisição não é um JSON válido" }, { status: 400 });
  }

  const parsed = registerFieldActivitySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Dados inválidos", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const result = await registerFieldActivity(auth.id, parsed.data, localDate());
  if (!result.ok) return failureResponse(result.error);

  return NextResponse.json(result.value, { status: 201 });
}
