import { SalesContract } from "./sales-contract.entity";
import { db } from "@/db/db";
import { salesContractsTable } from "@/db/schema";
import { eq ,and} from "drizzle-orm";
import { harvestsTable, propertiesTable, harvestRecordsTable, financialEntriesTable } from "@/db/schema";



export class SalesContractRepository{

        private toEntity(dados: typeof salesContractsTable.$inferSelect): SalesContract {
            return new SalesContract(
                dados.id,
                dados.buyer,
                Number(dados.quantity),
                Number(dados.unit_price),
                dados.unit,
                dados.contract_date,
                dados.harvest_id,
                dados.property_id,
                dados.payment_terms,
                dados.tax_id,
                dados.contact,
                dados.status,
                dados.cancellation_reason
        )};

        async getById (id : string){

                const [dados] = await db.select().from(salesContractsTable).where(eq(salesContractsTable.id , id)).limit(1)

                if (!dados) {
                        return null;
                }

                return this.toEntity(dados);
        }

        async getAll() {
                const dados = await db.select().from(salesContractsTable);

                return dados.map(dados => this.toEntity(dados))
        }

        async save(salesContract : SalesContract){
                const [dados] = await db.insert(salesContractsTable).values({
                       buyer: salesContract.getBuyer(),
                       total_amount : String(salesContract.getTotalAmount()),
                       quantity: String(salesContract.getQuantity()),
                       unit_price : String(salesContract.getUnitPrice()),
                       unit : salesContract.getUnit(),
                       contract_date : salesContract.getContractDate(),
                       harvest_id : salesContract.getHarvestId(),
                       property_id : salesContract.getPropertyId(),
                       payment_terms : salesContract.getPaymentTerms(),
                       tax_id : salesContract.getTaxId(),
                       contact : salesContract.getContact(),
                       status : salesContract.getStatus(),
                       cancellation_reason: salesContract.getCancellationReason()
                }).returning();

                return this.toEntity(dados)
        }

        async getWithFilters(filtros: {
                buyer?: string,
                harvest_id?: string,
                property_id?: string,
                status?: "PENDING" | "CONFIRMED" | "CANCELLED",
                start_date?: string,
                end_date?: string}) {

                const contracts = await this.getAll();

                return contracts.filter(contract => {

                        if (filtros.buyer !== undefined && !contract.getBuyer().toLowerCase().includes(filtros.buyer.toLowerCase())) {
                                return false;
                        }

                        if (filtros.harvest_id !== undefined && contract.getHarvestId() !== filtros.harvest_id) {
                                return false;
                        }

                        if (filtros.property_id !== undefined && contract.getPropertyId() !== filtros.property_id) {
                                return false;
                        }

                        if (filtros.status !== undefined && contract.getStatus() !== filtros.status) {
                                return false;           
                        }

                        if (filtros.start_date !== undefined && contract.getContractDate() < filtros.start_date) {
                                return false;
                        }

                        if (filtros.end_date !== undefined && contract.getContractDate() > filtros.end_date) {
                                return false;
                        }

                        return true;
                });
        }

        async update(salesContract : SalesContract){
                const [dados] = await db.update(salesContractsTable).set({
                       buyer: salesContract.getBuyer(),
                       total_amount : String(salesContract.getTotalAmount()),
                       quantity: String(salesContract.getQuantity()),
                       unit_price : String(salesContract.getUnitPrice()),
                       unit : salesContract.getUnit(),
                       contract_date : salesContract.getContractDate(),
                       harvest_id : salesContract.getHarvestId(),
                       property_id : salesContract.getPropertyId(),
                       payment_terms : salesContract.getPaymentTerms(),
                       tax_id : salesContract.getTaxId(),
                       contact : salesContract.getContact(),
                }).where(and(eq(salesContractsTable.id, salesContract.getId()), eq(salesContractsTable.status, "PENDING"))).returning();

                if (!dados) {
                        throw new Error("Contrato não encontrado ou não está pendente.");
                }

                return this.toEntity(dados)
        }

        async getHarvestData(harvest_id: string) {

                const [safra] = await db.select({ status: harvestsTable.status })
                        .from(harvestsTable)
                        .where(eq(harvestsTable.id, harvest_id))
                        .limit(1);
                return safra ?? null;
        }

        async getProperty(property_id: string) {
                const [propriedade] = await db.select({ id: propertiesTable.id })
                        .from(propertiesTable)
                        .where(eq(propertiesTable.id, property_id))
                        .limit(1);
                return propriedade !== undefined;
        }

        async cancelContract(salesContract: SalesContract) {

                const [dados] = await db.update(salesContractsTable).set({
                        status: salesContract.getStatus(),
                        cancellation_reason: salesContract.getCancellationReason()})
                        .where(and(eq(salesContractsTable.id, salesContract.getId()),eq(salesContractsTable.status, "PENDING"))).returning();

                if (!dados) {
                        throw new Error("Contrato não encontrado ou não está pendente.");
                }

                return this.toEntity(dados);
        }

        async remove(id: string) {

                const [excluido] = await db.delete(salesContractsTable)
                        .where(and(
                        eq(salesContractsTable.id, id),
                        eq(salesContractsTable.status, "PENDING")
                        )).returning({ id: salesContractsTable.id });

                return excluido !== undefined;
        }

        async confirmContract(id: string) {

                return await db.transaction(async (tx) => {
                        const [dados] = await tx.select().from(salesContractsTable)
                        .where(eq(salesContractsTable.id, id)).for("update");

                        if (!dados) {
                                throw new Error("Contrato de Venda não encontrado.");
                        }

                        const contrato = this.toEntity(dados);

                        if (contrato.getStatus() !== "PENDING") {
                                throw new Error("Contrato não pode ser confirmado.");
                        }

                        const [safra] = await tx.select().from(harvestsTable)
                        .where(eq(harvestsTable.id, contrato.getHarvestId())).for("update");

                        if (!safra) {
                                throw new Error("Safra não encontrada.");
                        }

                        if (["CANCELADA", "CANCELLED", "CANCELED"].includes(safra.status)) {
                                throw new Error("Não é possível vender produção de uma safra cancelada.");
                        }

                        if (["CONCLUIDA", "ARQUIVADA", "COMPLETED", "ARCHIVED"].includes(safra.status)) {
                                throw new Error("A safra está bloqueada para operações financeiras.");
                        }

                        const colheitas = await tx.select().from(harvestRecordsTable)
                        .where(eq(harvestRecordsTable.harvest_id, contrato.getHarvestId()));

                        const vendas = await tx.select().from(salesContractsTable)
                        .where(and(
                                eq(salesContractsTable.harvest_id, contrato.getHarvestId()),
                                eq(salesContractsTable.status, "CONFIRMED")
                        ));

                        const unidade = contrato.getUnit().trim().toLowerCase();

                        if (
                                colheitas.some(c => c.unit.trim().toLowerCase() !== unidade) ||
                                vendas.some(v => v.unit.trim().toLowerCase() !== unidade)
                        ) {
                                throw new Error("Unidades de medida incompatíveis.");
                        }

                        const totalColhido = colheitas.reduce((total, c) => total + Math.round(Number(c.volume_harvested) * 1000), 0);
                        const totalVendido = vendas.reduce((total, v) => total + Math.round(Number(v.quantity) * 1000), 0);

                        const saldoDisponivel = totalColhido - totalVendido;
                        const quantidade = Math.round(contrato.getQuantity() * 1000);

                        if (quantidade > saldoDisponivel) {
                                throw new Error( `Saldo colhido insuficiente. Saldo disponível: ${(saldoDisponivel / 1000).toFixed(3)} ${contrato.getUnit()}.`);
                        }


                        contrato.confirmContract();

                        const [confirmado] = await tx.update(salesContractsTable).set({status: contrato.getStatus()
                        }).where(and(
                                eq(salesContractsTable.id, contrato.getId()),
                                eq(salesContractsTable.status, "PENDING"))).returning();

                        if (!confirmado) {
                                throw new Error("Contrato não pode ser confirmado.");
                        }

                        await tx.insert(financialEntriesTable).values({
                                property_id: contrato.getPropertyId(),
                                harvest_id: contrato.getHarvestId(),
                                type: "INCOME",
                                category: "Venda de produção",
                                amount: contrato.getTotalAmount().toFixed(2)
                        });

                        return this.toEntity(confirmado);
                });
        }


}