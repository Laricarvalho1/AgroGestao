import { NextRequest } from "next/server";
import { EquipmentController } from "@/modules/equipments/equipment.controller";

const controller = new EquipmentController();

export async function GET() {
    return controller.getAll();
}

export async function POST(req: NextRequest) {
    return controller.create(req);
}