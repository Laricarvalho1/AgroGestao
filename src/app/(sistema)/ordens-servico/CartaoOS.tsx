import Selo from "@/components/ui/Selo";
import { formatCurrencyBRL, formatDateBR } from "@/lib/formatters";
import { formatarNumero, idCurto } from "@/lib/formatar";
import { ROTULO_TIPO, SITUACAO_ORDEM, type OrdemServico } from "./tipos";

type Props = {
  ordem: OrdemServico;
  equipamento: string;
  detalhe: string;
  mostrarCustos: boolean;
  children?: React.ReactNode; // botões de ação
};

export default function CartaoOS({ ordem, equipamento, detalhe, mostrarCustos, children }: Props) {
  const concluida = ordem.status === "COMPLETED";
  const borda = concluida
    ? "border-t-primary"
    : ordem.maintenance_type === "CORRECTIVE"
      ? "border-t-red-600"
      : "border-t-amber-500";

  return (
    <article className={`flex flex-col rounded-lg border border-[#bdc7b9] border-t-4 bg-white p-4 shadow-sm ${borda}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-lg font-bold">OS #{idCurto(ordem.id)}</p>
        <Selo {...SITUACAO_ORDEM[ordem.status]} />
      </div>

      <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-[#536052]">
        {ROTULO_TIPO[ordem.maintenance_type]} · aberta em {formatDateBR(ordem.created_at)}
      </p>

      <p className="mt-3 font-semibold break-words">
        {equipamento}
        {detalhe && <span className="font-normal text-[#536052]"> · {detalhe}</span>}
      </p>
      <p className="mt-1 text-sm break-words text-gray-800">{ordem.description}</p>

      <dl className="mt-3 grid grid-cols-2 gap-2 rounded-lg bg-[#f8f7f6] p-3 text-sm">
        <div>
          <dt className="text-xs text-[#536052]">Horímetro na abertura</dt>
          <dd className="font-semibold">{formatarNumero(ordem.hour_meter)} h</dd>
        </div>
        {mostrarCustos && concluida && (
          <div>
            <dt className="text-xs text-[#536052]">Custo total</dt>
            <dd className="font-semibold">{formatCurrencyBRL(ordem.total_cost)}</dd>
          </div>
        )}
        {mostrarCustos && concluida && (
          <div className="col-span-2 text-xs text-[#536052]">
            Peças {formatCurrencyBRL(ordem.parts_cost)} + mão de obra {formatCurrencyBRL(ordem.labor_cost)}
          </div>
        )}
      </dl>

      {children && <div className="mt-auto flex flex-wrap gap-2 pt-4">{children}</div>}
    </article>
  );
}
