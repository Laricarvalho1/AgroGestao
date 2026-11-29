import { isUUID } from "@/lib/uuid";
import { NextRequest, NextResponse } from "next/server";
import { EquipmentController } from "@/modules/equipments/equipment.controller";
import { getAuth, hasRole } from "@/lib/auth";

const controller = new EquipmentController();

type Contexto = {
    params: Promise<{ id: string }>
};

export async function GET(req: NextRequest, contexto: Contexto) {

    const auth = await getAuth();

    if (!auth) {
        return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    const { id } = await contexto.params;
    const equipamentoId = id;

    if (!isUUID(equipamentoId)) {
        return NextResponse.json({ erro: "ID inválido." }, { status: 400 });
    }

    return controller.getById(equipamentoId);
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
    const equipamentoId = id;

    if (!isUUID(equipamentoId)) {
        return NextResponse.json({ erro: "ID inválido." }, { status: 400 });
    }

    return controller.update(equipamentoId, req);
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
    const equipamentoId = id;

    if (!isUUID(equipamentoId)) {
        return NextResponse.json({ erro: "ID inválido." }, { status: 400 });
    }

    return controller.remove(equipamentoId);
}