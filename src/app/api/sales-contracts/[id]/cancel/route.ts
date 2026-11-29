import { NextRequest, NextResponse } from "next/server";
import { SalesContractController } from "@/modules/sales-contracts/sales-contract.controller";
import { getAuth, hasRole } from "@/lib/auth";

const controller = new SalesContractController();

type Contexto = {
    params: Promise<{ id: string }>
};

export async function POST(req: NextRequest, contexto: Contexto) {

    const auth = await getAuth();

    if (!auth) {
        return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    if (!hasRole(auth.role, "ADMIN")) {
        return NextResponse.json({ erro: "Acesso negado." }, { status: 403 });
    }

    const { id } = await contexto.params;

    return controller.cancelContract(id, req);
}