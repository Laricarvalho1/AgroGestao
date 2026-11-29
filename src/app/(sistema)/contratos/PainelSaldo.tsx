"use client";

import { CampoReferencia } from "@/components/ui/Campo";
import { formatarNumero } from "@/lib/formatar";
import type { Opcao } from "@/lib/referencias";
import { useSaldo } from "./useSaldo";

type Props = {
  safras: Opcao[];
  carregandoSafras: boolean;
  harvestId: string;
  aoMudar: (id: string) => void;
  versao: number; // muda quando os contratos mudam
};

// saco de 60 kg (RD-003)
const toneladas = (quantidade: number, unidade: string) => (unidade === "sc" ? (quantidade * 60) / 1000 : quantidade);

export default function PainelSaldo({ safras, carregandoSafras, harvestId, aoMudar, versao }: Props) {
  const { escolheu, consultando, saldo } = useSaldo(harvestId.trim(), versao);
  const comprometido = saldo && saldo.total_harvested > 0 ? Math.min(1, saldo.total_sold / saldo.total_harvested) : 0;

  return (
    <section aria-labelledby="titulo-saldo" className="rounded-lg border border-[#bdc7b9] border-t-4 border-t-primary bg-white p-5 shadow-sm">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[3fr_2fr]">
        <div className="flex min-w-0 flex-col gap-4">
          <h2 id="titulo-saldo" className="text-xl font-bold">
            Balanço de grãos para venda
          </h2>
          <p className="text-sm text-[#536052]">
            Só é possível vender o que já foi colhido e ainda não está em contratos confirmados (RD-003).
          </p>
          <div className="max-w-md">
            <CampoReferencia
              id="saldo-safra"
              rotulo="Safra"
              opcoes={safras}
              carregando={carregandoSafras}
              valor={harvestId}
              aoMudar={aoMudar}
            />
          </div>

          {saldo && (
            <div>
              <div
                className="h-3 w-full overflow-hidden rounded-full bg-gray-200"
                role="img"
                aria-label={`${Math.round(comprometido * 100)}% da colheita comprometida em vendas`}
              >
                <div className="h-3 rounded-full bg-primary" style={{ width: `${comprometido * 100}%` }} />
              </div>
              <p className="mt-2 text-sm text-[#536052]">
                Colhido: <strong>{formatarNumero(saldo.total_harvested, 3)} {saldo.unit}</strong> · Vendido em contratos confirmados:{" "}
                <strong>{formatarNumero(saldo.total_sold, 3)} {saldo.unit}</strong> ({Math.round(comprometido * 100)}%)
              </p>
            </div>
          )}
        </div>

        <div role="status" className="flex flex-col justify-center rounded-lg bg-[#f8f7f6] p-5">
          <p className="text-xs font-semibold tracking-wide text-[#536052] uppercase">Saldo disponível para nova venda</p>
          {saldo ? (
            <>
              <p className={`mt-1 text-4xl font-bold ${saldo.available <= 0 ? "text-red-700" : "text-primary"}`}>
                {formatarNumero(saldo.available, 3)} <span className="text-lg font-semibold">{saldo.unit}</span>
              </p>
              <p className="mt-2 text-sm">
                Equivalente: <strong>{formatarNumero(toneladas(saldo.available, saldo.unit), 2)} toneladas</strong>
              </p>
            </>
          ) : (
            <p className="mt-2 text-sm text-[#536052]">
              {!escolheu
                ? "Selecione a safra para ver o saldo."
                : consultando
                  ? "Consultando saldo..."
                  : "Não foi possível consultar o saldo desta safra agora."}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
