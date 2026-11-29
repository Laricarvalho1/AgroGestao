import { NextRequest } from "next/server";
import { ServiceOrderController } from "@/modules/service-orders/service-order.controller";

const controller = new ServiceOrderController();

type Contexto = {
    params: Promise<{ id: string }>
};

export async function GET(req: NextRequest, contexto: Contexto) {

    const { id } = await contexto.params;

    return controller.getById(id);
}

export async function PATCH(req: NextRequest, contexto: Contexto) {

    const { id } = await contexto.params;

    return controller.update(id, req);
}

export async function DELETE(req: NextRequest, contexto: Contexto) {

    const { id } = await contexto.params;

    return controller.remove(id);
}