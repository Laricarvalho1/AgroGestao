import { NextRequest, NextResponse } from "next/server";
import { ServiceOrderController } from "@/modules/service-orders/service-order.controller";
import { getAuth, hasRole } from "@/lib/auth";

const controller = new ServiceOrderController();

export async function GET() {

    const auth = await getAuth();

    if (!auth) {
        return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    return controller.getAll();
}

export async function POST(req: NextRequest) {

    const auth = await getAuth();

    if (!auth) {
        return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    if (!hasRole(auth.role, "ADMIN", "FIELD_MANAGER")) {
        return NextResponse.json({ erro: "Acesso negado." }, { status: 403 });
    }

    return controller.save(req);
}