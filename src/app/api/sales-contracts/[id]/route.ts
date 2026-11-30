import { NextRequest, NextResponse } from "next/server";
import { SalesContractController } from "@/modules/sales-contracts/sales-contract.controller";
import { getAuth, hasRole } from "@/lib/auth";

const controller = new SalesContractController();

type Contexto = {
    params: Promise<{ id: string }>
};

export async function GET(req: NextRequest, contexto: Contexto) {

    const auth = await getAuth();

    if (!auth) {
        return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    if (!hasRole(auth.role, "ADMIN")) {
        return NextResponse.json({ erro: "Acesso negado." }, { status: 403 });
    }

    const { id } = await contexto.params;

    return controller.getById(id);
}

export async function PATCH(req: NextRequest, contexto: Contexto) {

    const auth = await getAuth();

    if (!auth) {
        return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    if (!hasRole(auth.role, "ADMIN")) {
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

    if (!hasRole(auth.role, "ADMIN")) {
        return NextResponse.json({ erro: "Acesso negado." }, { status: 403 });
    }

    const { id } = await contexto.params;

    return controller.remove(id);
}