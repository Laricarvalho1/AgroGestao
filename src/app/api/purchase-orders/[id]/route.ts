import { requireAdmin } from "@/lib/auth";
import { isUUID } from "@/lib/uuid";
import { purchaseOrderSchema } from "@/modules/purchases/purchase";
import {
  PurchaseDomainError,
  updatePurchaseOrder,
} from "@/modules/purchases/purchase.repository";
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

  const body = await req.json().catch(() => null);
  const parsed = purchaseOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Dados inválidos" },
      { status: 400 },
    );
  }

  try {
    const updated = await updatePurchaseOrder(id, parsed.data);
    return NextResponse.json(updated, { status: 200 });
  } catch (err) {
    if (err instanceof PurchaseDomainError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    throw err;
  }
}