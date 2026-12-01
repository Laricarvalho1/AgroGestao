import { SalesContract } from "./sales-contract.entity";
import { SalesContractRepository } from "./sales-contract.repository";

function validarDocumentoComprador(value: unknown): asserts value is string {
    if (typeof value !== "string" || !value.trim()) {
        throw new Error("O CPF/CNPJ do comprador é obrigatório.");
    }

    const digits = value.replace(/\D/g, "");
    if (!/^[\d.\-/\s]+$/.test(value) || (digits.length !== 11 && digits.length !== 14)) {
        throw new Error("Informe um CPF (11 dígitos) ou CNPJ (14 dígitos).");
    }
}

function validarUnidadeProducao(value: unknown): asserts value is "sc" | "t" {
    if (value !== "sc" && value !== "t") {
        throw new Error("A unidade de produção deve ser 'sc' ou 't'.");
    }
}

export class SalesContractService{

    private salesContractRepository = new SalesContractRepository()

    async getAll(){
        const salesContract = await this.salesContractRepository.getAll()
        return salesContract;
    }

    async getById(id : string) {
        const salesContract = await this.salesContractRepository.getById(id)

        if(!salesContract){
            throw new Error("Contrato de Venda não encontrado.");
        }

        return salesContract;
    }

    async getWithFilters(filtros: {
        buyer?: string,
        harvest_id?: string,
        property_id?: string,
        status?: "PENDING" | "CONFIRMED" | "CANCELLED",
        start_date?: string,
        end_date?: string}) {

            const contracts = await this.salesContractRepository.getWithFilters(filtros);

            return contracts;
    }

    async cancelContract(id: string, reason: string) {

        return await this.salesContractRepository.cancelContract(id, reason);

    }
    async registerIncomeForContract(id: string) {  

        return await this.salesContractRepository.registerIncomeForContract(id);
    }

    async save(dados : {
        buyer: string,
        quantity: number,
        unit_price: number,
        unit: string,
        contract_date: string,
        harvest_id: string,
        property_id: string,
        payment_terms: string,
        tax_id?: string | null,
        contact?: string | null,
        }){

        validarUnidadeProducao(dados.unit);
        validarDocumentoComprador(dados.tax_id);

        const salesContract = new SalesContract(null, dados.buyer,
            dados.quantity,
            dados.unit_price,
            dados.unit,
            dados.contract_date,
            dados.harvest_id,
            dados.property_id,
            dados.payment_terms,
            dados.tax_id ?? null,
            dados.contact ?? null)

        const safra = await this.salesContractRepository.getHarvestData(salesContract.getHarvestId());

        if (!safra) {
            throw new Error("Safra não encontrada.");
        }

        if (!await this.salesContractRepository.getProperty(salesContract.getPropertyId())) {
            throw new Error("Propriedade não encontrada.");
        }

        if (safra.property_id !== salesContract.getPropertyId()) {
            throw new Error("A safra não pertence à propriedade informada.");
        }

        const statusSafra = safra.status.trim().toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

        if (["CANCELADA", "CANCELED", "CANCELLED"].includes(statusSafra)) {
            throw new Error("Não é permitido vender produção de uma safra cancelada.");
        }

        if (["CONCLUIDA", "ARQUIVADA", "COMPLETED", "ARCHIVED"].includes(statusSafra)) {
            throw new Error("A safra está encerrada e bloqueada para operações financeiras.");
        }

        const unidadesRegistradas = await this.salesContractRepository.getHarvestUnits(salesContract.getHarvestId());

        if (unidadesRegistradas.some(unit => unit !== salesContract.getUnit().trim().toLowerCase())) {
            throw new Error("Unidades de medida incompatíveis.");
        }

        return this.salesContractRepository.save(salesContract);

    }


    async update(dados: {
        id: string,
        buyer?: string,
        quantity?: number,
        unit_price?: number,
        unit?: string,
        contract_date?: string,
        harvest_id?: string,
        property_id?: string,
        payment_terms?: string,
        tax_id?: string | null,
        contact?: string | null
    }){

        const salesContract = await this.getById(dados.id);

        if (salesContract.getStatus() !== "PENDING") {
            throw new Error("Não é possível atualizar um contrato confirmado ou cancelado.");
        }

        const harvest_id = dados.harvest_id ?? salesContract.getHarvestId();
        const property_id = dados.property_id ?? salesContract.getPropertyId();

        const safra = await this.salesContractRepository.getHarvestData(harvest_id);

        if (!safra) {
            throw new Error("Safra não encontrada.");
        }

        if (!await this.salesContractRepository.getProperty(property_id)) {
            throw new Error("Propriedade não encontrada.");
        }

        if (safra.property_id !== property_id) {
            throw new Error("A safra não pertence à propriedade informada.");
        }

        const statusSafra = safra.status.trim().toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        if (["CANCELADA", "CANCELED", "CANCELLED"].includes(statusSafra)) {
            throw new Error("Não é permitido vender produção de uma safra cancelada.");
        }

        if (["CONCLUIDA", "ARQUIVADA", "COMPLETED", "ARCHIVED"].includes(statusSafra)) {
            throw new Error("A safra está bloqueada para operações financeiras.");
        }

        if (dados.unit !== undefined) validarUnidadeProducao(dados.unit);
        salesContract.updateData(dados);
        validarDocumentoComprador(salesContract.getTaxId());

        const unidadesRegistradas = await this.salesContractRepository.getHarvestUnits(
            salesContract.getHarvestId()
        );

        if (unidadesRegistradas.some(unit => unit !== salesContract.getUnit().trim().toLowerCase())) {
            throw new Error("Unidades de medida incompatíveis.");
        }

        return await this.salesContractRepository.update(salesContract);
    }

    async remove(id: string) {

        const salesContract = await this.getById(id);

        if (salesContract.getStatus() !== "PENDING") {
            throw new Error("Não é possível excluir um contrato confirmado ou cancelado.");
        }

        const excluido = await this.salesContractRepository.remove(id);

        if (!excluido) {
            throw new Error("Contrato não encontrado ou não está pendente.");
        }
    }
    
    async confirmContract(id: string) {

        return await this.salesContractRepository.confirmContract(id);
    }
    
}