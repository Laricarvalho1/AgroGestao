import {
  assertContractAllowsFinancialMutation,
  createFinancialEntry,
  listFinancialEntries,
} from "@/db/queries";
import { requireAdmin } from "@/lib/auth";
import {
  CreateFinancialEntryDTO,
  createFinancialEntrySchema,
  ResponseFinancialEntryDTO,
} from "@/modules/financial/financial-entry.dto";
import { FinancialEntry } from "@/modules/financial/financial-entry.entity";
import { HARVEST_FINANCIAL_LOCK_MESSAGE } from "@/modules/financial/harvest-lock";
import { NextRequest, NextResponse } from "next/server";
import { SalesContractService } from "@/modules/sales-contracts/sales-contract.service";
import { isUUID } from "@/lib/uuid";

export async function GET(): Promise<NextResponse> {
  const admin = await requireAdmin();
  if (!admin)
    return NextResponse.json({ error: "Acesso negado" }, { status: 403 });

  const rows = await listFinancialEntries();
  const response = rows
    .map((r) => FinancialEntry.fromDB(r)!)
    .map(ResponseFinancialEntryDTO.fromEntry);

  return NextResponse.json(response, { status: 200 });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const admin = await requireAdmin();
  if (!admin)
    return NextResponse.json({ error: "Acesso negado" }, { status: 403 });

  const body = await req.json();

  if (
    body &&
    typeof body === "object" &&
    !Array.isArray(body) &&
    "contract_id" in body
  ) {
    if (typeof body.contract_id !== "string" || !isUUID(body.contract_id)) {
      return NextResponse.json(
        { error: "ID de contrato inválido" },
        { status: 400 },
      );
    }

    try {
      await assertContractAllowsFinancialMutation(body.contract_id);

      const row = await new SalesContractService().registerIncomeForContract(
        body.contract_id,
      );

      const entity = FinancialEntry.fromDB(row)!;

      return NextResponse.json(ResponseFinancialEntryDTO.fromEntry(entity), {
        status: 201,
      });
    } catch (erro) {
      const message =
        erro instanceof Error ? erro.message : "Erro interno ao lançar receita";

      if (message === "HARVEST_LOCKED") {
        return NextResponse.json(
          { error: HARVEST_FINANCIAL_LOCK_MESSAGE },
          { status: 422 },
        );
      }

      if (message === "HARVEST_NOT_FOUND") {
        return NextResponse.json(
          { error: "Safra vinculada não encontrada." },
          { status: 404 },
        );
      }

      const status =
        message === "Contrato de Venda não encontrado."
          ? 404
          : [
                "Somente contratos confirmados podem gerar receita.",
                "Este contrato já possui lançamento financeiro.",
              ].includes(message)
            ? 409
            : 500;

      return NextResponse.json({ error: message }, { status });
    }
  }

  if (
    body &&
    body.type === "INCOME" &&
    typeof body.category === "string" &&
    body.category.trim().toLowerCase() === "venda de produção"
  ) {
    return NextResponse.json(
      { error: "Para registrar a receita de venda, informe contract_id." },
      { status: 400 },
    );
  }

  const parsed = createFinancialEntrySchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Dados inválidos", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  try {
    const dto = new CreateFinancialEntryDTO(parsed.data);
    const created = FinancialEntry.fromDB(await createFinancialEntry(dto))!;

    return NextResponse.json(ResponseFinancialEntryDTO.fromEntry(created), {
      status: 201,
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