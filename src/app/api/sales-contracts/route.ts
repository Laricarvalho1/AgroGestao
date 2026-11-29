import { NextRequest, NextResponse } from "next/server";
import { SalesContractController } from "@/modules/sales-contracts/sales-contract.controller";
import { getAuth, hasRole } from "@/lib/auth";

const controller = new SalesContractController();

export async function GET(req: NextRequest) {

    const auth = await getAuth();

    if (!auth) {
        return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    if (!hasRole(auth.role, "ADMIN")) {
        return NextResponse.json({ erro: "Acesso negado." }, { status: 403 });
    }

    return controller.getAll(req);
}

export async function POST(req: NextRequest) {

    const auth = await getAuth();

    if (!auth) {
        return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    if (!hasRole(auth.role, "ADMIN")) {
        return NextResponse.json({ erro: "Acesso negado." }, { status: 403 });
    }

    return controller.save(req);
}