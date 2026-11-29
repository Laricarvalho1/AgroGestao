import { NextRequest, NextResponse } from "next/server";
import { ServiceOrderController } from "@/modules/service-orders/service-order.controller";
import { getAuth, hasRole } from "@/lib/auth";

const controller = new ServiceOrderController();

type Contexto = {
    params: Promise<{ id: string }>
};

export async function GET(req: NextRequest, contexto: Contexto) {

    const auth = await getAuth();

    if (!auth) {
        return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    const { id } = await contexto.params;

    return controller.getById(id);
}

export async function PATCH(req: NextRequest, contexto: Contexto) {

    const auth = await getAuth();

    if (!auth) {
        return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    if (!hasRole(auth.role, "ADMIN", "FIELD_MANAGER")) {
        return NextResponse.json({ erro: "Acesso negado." }, { status: 403 });
    }

    const { id } = await contexto.params;

    return controller.update(id, req);
}

export async function DELETE(req: NextRequest, contexto: Contexto) {

    const auth = await getAuth();

    if (!auth) {
        return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    if (!hasRole(auth.role, "ADMIN", "FIELD_MANAGER")) {
        return NextResponse.json({ erro: "Acesso negado." }, { status: 403 });
    }

    const { id } = await contexto.params;

    return controller.remove(id);
}