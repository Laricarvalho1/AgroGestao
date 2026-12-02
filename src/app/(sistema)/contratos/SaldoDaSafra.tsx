import { formatarNumero } from "@/lib/formatar";
import type { SaldoSafra } from "./tipos";

// Resumo do saldo dentro do formulário
export default function PainelSaldoForm({
  escolheuSafra,
  consultando,
  saldo,
}: {
  escolheuSafra: boolean;
  consultando: boolean;
  saldo: SaldoSafra | null;
}) {
  const caixa = "rounded-lg border p-3 text-sm";

  if (!escolheuSafra) {
    return <p className={`${caixa} border-gray-200 bg-gray-50 text-gray-700`}>Selecione a safra para ver o saldo disponível para venda.</p>;
  }

  if (consultando) {
    return <p className={`${caixa} border-gray-200 bg-gray-50 text-gray-700`}>Consultando saldo da safra...</p>;
  }

  if (!saldo) {
    return (
      <p role="status" className={`${caixa} border-amber-300 bg-amber-50 text-amber-900`}>
        Não foi possível consultar o saldo desta safra agora. Você pode salvar o contrato, mas o saldo será conferido na hora de
        confirmá-lo.
      </p>
    );
  }

  const semSaldo = saldo.available <= 0;

  return (
    <div role="status" className={`${caixa} ${semSaldo ? "border-red-300 bg-red-50 text-red-900" : "border-green-300 bg-green-50 text-green-900"}`}>
      <p className="font-semibold">Saldo disponível para venda</p>
      <p className="text-2xl font-bold">
        {formatarNumero(saldo.available, 3)} {saldo.unit}
      </p>
      <p className="mt-1 text-xs">
        Colhido: {formatarNumero(saldo.total_harvested, 3)} {saldo.unit} · Vendido (contratos confirmados):{" "}
        {formatarNumero(saldo.total_sold, 3)} {saldo.unit}
        {semSaldo && " · Sem saldo para novas vendas."}
      </p>
      {saldo.outras_unidades && <p className="mt-1 text-xs">Há registros em outra unidade, que não foram somados (RD-004).</p>}
    </div>
  );
}
