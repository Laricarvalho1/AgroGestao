import { NextRequest } from "next/server";
import { ServiceOrderController } from "@/modules/service-orders/service-order.controller";

const controller = new ServiceOrderController();

export async function GET() {
    return controller.getAll();
}

export async function POST(req: NextRequest) {
    return controller.save(req);
}