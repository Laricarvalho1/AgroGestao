"use client";

import { FiPrinter, FiX } from "react-icons/fi";
import Botao from "@/components/ui/Botao";
import { formatCurrencyBRL, formatDateBR } from "@/lib/formatters";
import { formatarNumero, formatarPrecoUnitario, idCurto } from "@/lib/formatar";
import type { Contrato } from "./tipos";

type Props = {
  contrato: Contrato;
  propriedade: string;
  safra: string;
  aoFechar: () => void;
};

export default function Comprovante({
  contrato,
  propriedade,
  safra,
  aoFechar,
}: Props) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4">
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #comprovante-venda, #comprovante-venda * { visibility: visible !important; }
          #comprovante-venda .no-print { display: none !important; }
          #comprovante-venda {
            position: fixed !important;
            inset: 0 !important;
            width: 100% !important;
            max-width: none !important;
            margin: 0 !important;
            border: 0 !important;
            box-shadow: none !important;
          }
        }
      `}</style>
      <section
        id="comprovante-venda"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-comprovante-venda"
        className="w-full max-w-2xl rounded-xl border border-[#bdc7b9] bg-white p-6 shadow-xl"
      >
        <div className="no-print mb-5 flex justify-end gap-2">
          <Botao onClick={() => window.print()}>
            <FiPrinter aria-hidden="true" /> Imprimir
          </Botao>
          <Botao onClick={aoFechar} aria-label="Fechar comprovante">
            <FiX aria-hidden="true" /> Fechar
          </Botao>
        </div>

        <header className="border-b border-[#bdc7b9] pb-4 text-center">
          <p className="text-xs font-semibold tracking-wide text-[#536052] uppercase">
            AgroGestão
          </p>
          <h2
            id="titulo-comprovante-venda"
            className="mt-1 text-xl font-bold text-primary"
          >
            Comprovante gerencial de venda
          </h2>
          <p className="mt-2 inline-block rounded bg-[#f1f0ed] px-3 py-1 text-sm font-semibold text-[#536052]">
            Comprovante gerencial sem valor fiscal
          </p>
        </header>

        <dl className="mt-5 grid grid-cols-1 gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-[#536052]">Contrato</dt>
            <dd className="font-semibold">#{idCurto(contrato.id)}</dd>
          </div>
          <div>
            <dt className="text-[#536052]">Data</dt>
            <dd className="font-semibold">{formatDateBR(contrato.contract_date)}</dd>
          </div>
          <div>
            <dt className="text-[#536052]">Comprador</dt>
            <dd className="font-semibold">{contrato.buyer}</dd>
          </div>
          <div>
            <dt className="text-[#536052]">CPF/CNPJ</dt>
            <dd className="font-semibold">{contrato.tax_id || "Não informado"}</dd>
          </div>
          <div>
            <dt className="text-[#536052]">Propriedade</dt>
            <dd className="font-semibold">{propriedade}</dd>
          </div>
          <div>
            <dt className="text-[#536052]">Safra</dt>
            <dd className="font-semibold">{safra}</dd>
          </div>
          <div>
            <dt className="text-[#536052]">Quantidade</dt>
            <dd className="font-semibold">
              {formatarNumero(contrato.quantity, 3)} {contrato.unit}
            </dd>
          </div>
          <div>
            <dt className="text-[#536052]">Preço unitário</dt>
            <dd className="font-semibold">
              {formatarPrecoUnitario(contrato.unit_price)}
            </dd>
          </div>
          <div>
            <dt className="text-[#536052]">Valor total</dt>
            <dd className="font-semibold">{formatCurrencyBRL(contrato.total_amount)}</dd>
          </div>
          <div>
            <dt className="text-[#536052]">Condição de pagamento</dt>
            <dd className="font-semibold">{contrato.payment_terms}</dd>
          </div>
          {contrato.contact && (
            <div className="sm:col-span-2">
              <dt className="text-[#536052]">Contato</dt>
              <dd className="font-semibold">{contrato.contact}</dd>
            </div>
          )}
        </dl>
      </section>
    </div>
  );
}
