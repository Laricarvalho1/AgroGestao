import { requireAdmin } from "@/lib/auth";
import { purchaseOrderSchema } from "@/modules/purchases/purchase";
import {
  createPurchaseOrder,
  listPurchaseOrders,
  PurchaseDomainError,
} from "@/modules/purchases/purchase.repository";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest): Promise<NextResponse> {
  const admin = await requireAdmin();
  if (!admin)
    return NextResponse.json({ error: "Acesso negado" }, { status: 403 });

  const status = req.nextUrl.searchParams.get("status") ?? undefined;
  const supplierId = req.nextUrl.searchParams.get("supplier_id") ?? undefined;
  const search = req.nextUrl.searchParams.get("search") ?? undefined;

  const orders = await listPurchaseOrders({ status, supplierId, search });
  return NextResponse.json(orders, { status: 200 });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const admin = await requireAdmin();
  if (!admin)
    return NextResponse.json({ error: "Acesso negado" }, { status: 403 });

  const body = await req.json().catch(() => null);
  const parsed = purchaseOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Dados inválidos" },
      { status: 400 },
    );
  }

  try {
    const created = await createPurchaseOrder(admin.id, parsed.data);
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    if (err instanceof PurchaseDomainError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    throw err;
  }
}