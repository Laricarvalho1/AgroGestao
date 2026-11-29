"use client";

import { useState } from "react";
import { FiClipboard } from "react-icons/fi";
import Aviso from "@/components/ui/Aviso";
import Botao from "@/components/ui/Botao";
import { CampoSelecao, CampoTexto } from "@/components/ui/Campo";
import { formatarNumero, lerNumero, numeroParaCampo } from "@/lib/formatar";
import { mensagemDoErro, requisitar } from "@/lib/http";
import { erroNumero, VALOR_MAXIMO } from "@/lib/validacao";
import type { Equipamento } from "./tipos";

type Props = {
  equipamentos: Equipamento[];
  aoAtualizar: () => void;
};

export default function AtualizarHorimetro({ equipamentos, aoAtualizar }: Props) {
  const [escolhido, setEscolhido] = useState("");
  const [novo, setNovo] = useState("");
  const [tentou, setTentou] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: "sucesso" | "erro"; texto: string } | null>(null);

  const equipamento = equipamentos.find((e) => e.id === escolhido);

  let erro = erroNumero(novo, "o novo horímetro", { casas: 2, max: VALOR_MAXIMO });
  if (!erro && equipamento && lerNumero(novo) < equipamento.current_hour_meter) {
    erro = `O horímetro não pode ser menor que o último registrado (${numeroParaCampo(equipamento.current_hour_meter)} h).`;
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setTentou(true);
    if (!equipamento || erro) return;

    setEnviando(true);
    setAviso(null);
    try {
      await requisitar(`/api/equipments/${equipamento.id}`, {
        metodo: "PATCH",
        corpo: { current_hour_meter: lerNumero(novo) },
      });
      setAviso({ tipo: "sucesso", texto: `Horímetro de ${equipamento.identification} atualizado para ${formatarNumero(lerNumero(novo))} h.` });
      setNovo("");
      setTentou(false);
      aoAtualizar();
    } catch (e) {
      setAviso({ tipo: "erro", texto: mensagemDoErro(e) });
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section aria-labelledby="titulo-horimetro" className="rounded-lg border border-[#bdc7b9] border-t-4 border-t-primary bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#f1f0ed] text-primary">
          <FiClipboard aria-hidden="true" />
        </span>
        <div>
          <h2 id="titulo-horimetro" className="text-xl font-bold">
            Atualização rápida de horímetro
          </h2>
          <p className="text-sm text-[#536052]">O horímetro deve ser igual ou superior à última leitura registrada.</p>
        </div>
      </div>

      <form onSubmit={enviar} noValidate className="grid grid-cols-1 items-start gap-4 md:grid-cols-[2fr_1fr_1fr_auto]">
        <CampoSelecao
          id="horimetro-equipamento"
          rotulo="Equipamento"
          value={escolhido}
          onChange={(e) => setEscolhido(e.target.value)}
          erro={tentou && !equipamento ? "Selecione o equipamento." : undefined}
          disabled={enviando}
        >
          <option value="">Selecione...</option>
          {equipamentos.map((e) => (
            <option key={e.id} value={e.id}>
              {e.identification} — {e.brand} {e.model}
            </option>
          ))}
        </CampoSelecao>

        <CampoTexto
          id="horimetro-ultimo"
          rotulo="Último horímetro (h)"
          value={equipamento ? formatarNumero(equipamento.current_hour_meter) : ""}
          readOnly
          disabled
        />

        <CampoTexto
          id="horimetro-novo"
          rotulo="Novo horímetro (h)"
          inputMode="decimal"
          placeholder="Ex.: 1432,0"
          value={novo}
          onChange={(e) => setNovo(e.target.value)}
          erro={tentou ? erro : undefined}
          disabled={enviando}
        />

        <Botao type="submit" variante="primario" disabled={enviando} className="md:mt-6">
          {enviando ? "Salvando..." : "Atualizar horímetro"}
        </Botao>
      </form>

      {aviso && (
        <div className="mt-4">
          <Aviso tipo={aviso.tipo} aoFechar={() => setAviso(null)}>
            {aviso.texto}
          </Aviso>
        </div>
      )}
    </section>
  );
}
