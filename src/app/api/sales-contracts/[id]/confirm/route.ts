import { SalesContractController } from "@/modules/sales-contracts/sales-contract.controller";

const controller = new SalesContractController();

type Contexto = {
    params: Promise<{ id: string }>;
};

export async function POST(req: Request, contexto: Contexto) {

    const { id } = await contexto.params;

    return controller.confirmContract(id);
}