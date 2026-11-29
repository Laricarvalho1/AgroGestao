import { NextRequest, NextResponse } from "next/server";
import { ServiceOrderController } from "@/modules/service-orders/service-order.controller";
import { getAuth } from "@/lib/auth";

const controller = new ServiceOrderController();

type Contexto = {
    params: Promise<{ equipmentId: string }>
};

export async function GET(req: NextRequest, contexto: Contexto) {

    const auth = await getAuth();

    if (!auth) {
        return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    const { equipmentId } = await contexto.params;

    return controller.getOpenByEquipment(equipmentId);
}