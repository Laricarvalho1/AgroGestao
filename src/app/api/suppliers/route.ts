import { requireAdmin } from "@/lib/auth";
import { supplierSchema } from "@/modules/purchases/purchase";
import {
  createSupplier,
  listSuppliers,
  PurchaseDomainError,
} from "@/modules/purchases/purchase.repository";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest): Promise<NextResponse> {
  const admin = await requireAdmin();
  if (!admin)
    return NextResponse.json({ error: "Acesso negado" }, { status: 403 });

  const search = req.nextUrl.searchParams.get("search") ?? undefined;
  const statusParam = req.nextUrl.searchParams.get("status");
  const status =
    statusParam === "active" || statusParam === "inactive"
      ? statusParam
      : "all";

  const suppliers = await listSuppliers({ search, status });
  return NextResponse.json(suppliers, { status: 200 });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const admin = await requireAdmin();
  if (!admin)
    return NextResponse.json({ error: "Acesso negado" }, { status: 403 });

  const body = await req.json().catch(() => null);
  const parsed = supplierSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Dados inválidos" },
      { status: 400 },
    );
  }

  try {
    const created = await createSupplier(parsed.data);
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    if (err instanceof PurchaseDomainError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    throw err;
  }
}