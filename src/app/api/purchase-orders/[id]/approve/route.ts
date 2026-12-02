import { requireAdmin } from "@/lib/auth";
import { isUUID } from "@/lib/uuid";
import {
  approvePurchaseOrder,
  PurchaseDomainError,
} from "@/modules/purchases/purchase.repository";
import { NextRequest, NextResponse } from "next/server";

export async function POST(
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
    const approved = await approvePurchaseOrder(id);
    return NextResponse.json(approved, { status: 200 });
  } catch (err) {
    if (err instanceof PurchaseDomainError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    throw err;
  }
}