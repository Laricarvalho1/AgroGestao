import { markFinancialEntryReceived } from "@/db/queries";
import { requireAdmin } from "@/lib/auth";
import { isUUID } from "@/lib/uuid";
import { receiveFinancialEntrySchema, ResponseFinancialEntryDTO } from "@/modules/financial/financial-entry.dto";
import { FinancialEntry } from "@/modules/financial/financial-entry.entity";
import { NextRequest, NextResponse } from "next/server";

// RF-090: registra o recebimento da receita de um contrato (A receber -> Recebida)
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Acesso negado" }, { status: 403 });

  const { id } = await params;
  if (!isUUID(id)) return NextResponse.json({ error: "ID inválido" }, { status: 400 });

  const body = await req.json().catch(() => ({}));
  const parsed = receiveFinancialEntrySchema.safeParse(body ?? {});
  if (!parsed.success) {
    return NextResponse.json({ error: "Dados inválidos", details: parsed.error.flatten() }, { status: 400 });
  }

  const result = await markFinancialEntryReceived(id, parsed.data.received_at ?? new Date());

  if (!result.ok) {
    const resposta = {
      NOT_FOUND: ["Lançamento não encontrado", 404],
      NOT_CONTRACT_INCOME: ["Somente receitas de contratos de venda podem ser marcadas como recebidas", 409],
      ALREADY_RECEIVED: ["Esta receita já foi marcada como recebida", 409],
    } as const;
    const [error, status] = resposta[result.reason];
    return NextResponse.json({ error }, { status });
  }

  return NextResponse.json(ResponseFinancialEntryDTO.fromEntry(FinancialEntry.fromDB(result.row)!), { status: 200 });
}
