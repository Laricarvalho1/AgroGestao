import { listSupplyAlerts } from "@/db/queries";
import { getAuth, hasRole } from "@/lib/auth";
import { localDate } from "@/modules/supplies/supply";
import { NextResponse } from "next/server";

export async function GET(): Promise<NextResponse> {
  const auth = await getAuth();
  if (!auth) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  if (!hasRole(auth.role, "ADMIN", "FIELD_MANAGER")) return NextResponse.json({ error: "Acesso negado" }, { status: 403 });

  return NextResponse.json(await listSupplyAlerts(localDate()), { status: 200 });
}
