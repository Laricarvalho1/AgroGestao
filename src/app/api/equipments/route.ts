import { NextRequest, NextResponse } from "next/server";
import { EquipmentController } from "@/modules/equipments/equipment.controller";
import { getAuth, hasRole } from "@/lib/auth";

const controller = new EquipmentController();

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

    return controller.create(req);
}