"use client";

import { useState } from "react";
import Botao from "@/components/ui/Botao";
import { CampoSelecao, CampoTexto, CampoTextoLongo } from "@/components/ui/Campo";
import Modal from "@/components/ui/Modal";
import { lerNumero, numeroParaCampo } from "@/lib/formatar";
import { mensagemDoErro, requisitar } from "@/lib/http";
import { erroNumero, erroTexto, temErros, VALOR_MAXIMO, type Erros } from "@/lib/validacao";
import type { Equipamento } from "../frota/tipos";
import { ROTULO_TIPO, type OrdemServico, type TipoManutencao } from "./tipos";

type Props = {
  ordem: OrdemServico | null; // null = abrir nova OS
  equipamentos: Equipamento[];
  equipamentoInicial?: string;
  inline?: boolean; // formulário fixo na página (Operador) em vez de janela
  aoCancelar: () => void;
  aoSalvar: (mensagem: string) => void;
};

type Dados = {
  equipment_id: string;
  maintenance_type: "" | TipoManutencao;
  hour_meter: string;
  description: string;
};

const LIMITE_DESCRICAO = 200;
const SUBTITULO_TIPO: Record<TipoManutencao, string> = {
  PREVENTIVE: "Revisão e checagem",
  CORRECTIVE: "Quebra ou falha",
};

export default function FormOS({ ordem, equipamentos, equipamentoInicial, inline, aoCancelar, aoSalvar }: Props) {
  const disponiveis = equipamentos.filter((e) => e.status === "AVAILABLE");
  const inicial = equipamentos.find((e) => e.id === equipamentoInicial);

  const [dados, setDados] = useState<Dados>({
    equipment_id: ordem?.equipment_id ?? inicial?.id ?? "",
    maintenance_type: ordem?.maintenance_type ?? "",
    hour_meter: ordem ? numeroParaCampo(ordem.hour_meter) : inicial ? numeroParaCampo(inicial.current_hour_meter) : "",
    description: ordem?.description ?? "",
  });
  const [tentou, setTentou] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erroEnvio, setErroEnvio] = useState("");

  const equipamento = equipamentos.find((e) => e.id === dados.equipment_id);

  const todosErros: Erros = {
    maintenance_type: dados.maintenance_type ? undefined : "Selecione o tipo de manutenção.",
    description: erroTexto(dados.description, "a descrição da ocorrência", LIMITE_DESCRICAO),
  };
  if (!ordem) {
    todosErros.equipment_id = dados.equipment_id ? undefined : "Selecione o equipamento.";
    todosErros.hour_meter = erroNumero(dados.hour_meter, "o horímetro atual", { casas: 2, max: VALOR_MAXIMO });
    if (!todosErros.hour_meter && equipamento && lerNumero(dados.hour_meter) < equipamento.current_hour_meter) {
      todosErros.hour_meter = `O horímetro não pode ser menor que o último registrado (${numeroParaCampo(equipamento.current_hour_meter)} h).`;
    }
  }
  const erros = tentou ? todosErros : {};

  function escolherEquipamento(id: string) {
    const escolhido = equipamentos.find((e) => e.id === id);
    setDados((antigo) => ({
      ...antigo,
      equipment_id: id,
      hour_meter: escolhido ? numeroParaCampo(escolhido.current_hour_meter) : "",
    }));
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setTentou(true);
    if (temErros(todosErros)) return;

    setEnviando(true);
    setErroEnvio("");
    try {
      if (ordem) {
        await requisitar(`/api/service-orders/${ordem.id}`, {
          metodo: "PATCH",
          corpo: { maintenance_type: dados.maintenance_type, description: dados.description.trim() },
        });
        aoSalvar("Ordem de serviço atualizada.");
      } else {
        await requisitar("/api/service-orders", {
          metodo: "POST",
          corpo: {
            equipment_id: dados.equipment_id,
            maintenance_type: dados.maintenance_type,
            hour_meter: lerNumero(dados.hour_meter),
            description: dados.description.trim(),
          },
        });
        aoSalvar(`Ordem de serviço aberta. ${equipamento?.identification ?? "O equipamento"} está em manutenção até o encerramento.`);
      }
    } catch (erro) {
      setErroEnvio(mensagemDoErro(erro));
      setEnviando(false);
    }
  }

  const formulario = (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
      <p className="text-xs text-gray-600">Campos com * são obrigatórios.</p>

      <fieldset disabled={enviando} aria-describedby={erros.maintenance_type ? "maintenance_type-erro" : undefined}>
        <legend className="mb-1 text-sm font-medium text-gray-800">
          Tipo de manutenção <span className="text-red-700" aria-hidden="true">*</span>
        </legend>
        <div className="grid grid-cols-2 gap-3">
          {(Object.keys(ROTULO_TIPO) as TipoManutencao[]).map((tipo) => (
            <label
              key={tipo}
              className="flex min-h-14 cursor-pointer items-center gap-3 rounded-lg border border-gray-300 bg-white px-3 py-2 has-checked:border-primary has-checked:bg-green-50 has-focus-visible:outline-2 has-focus-visible:outline-primary"
            >
              <input
                type="radio"
                name="maintenance_type"
                value={tipo}
                checked={dados.maintenance_type === tipo}
                onChange={() => setDados((antigo) => ({ ...antigo, maintenance_type: tipo }))}
                className="size-4 accent-primary"
              />
              <span className="text-sm">
                <span className="block font-semibold">{ROTULO_TIPO[tipo]}</span>
                <span className="text-xs text-gray-600">{SUBTITULO_TIPO[tipo]}</span>
              </span>
            </label>
          ))}
        </div>
        {erros.maintenance_type && (
          <p id="maintenance_type-erro" className="mt-1 text-sm text-red-700">
            {erros.maintenance_type}
          </p>
        )}
      </fieldset>

      {ordem ? (
        <p className="rounded-lg bg-[#f8f7f6] p-3 text-sm">
          Equipamento: <strong>{equipamento?.identification ?? "—"}</strong>
        </p>
      ) : (
        <div className={inline ? "grid grid-cols-1 gap-4 sm:grid-cols-2" : "flex flex-col gap-4"}>
          <CampoSelecao
            id="equipment_id"
            rotulo="Equipamento / matrícula"
            obrigatorio
            value={dados.equipment_id}
            onChange={(e) => escolherEquipamento(e.target.value)}
            erro={erros.equipment_id}
            dica={disponiveis.length === 0 ? "Nenhum equipamento disponível: todos estão com OS aberta." : undefined}
            disabled={enviando}
          >
            <option value="">Selecione...</option>
            {disponiveis.map((e) => (
              <option key={e.id} value={e.id}>
                {e.identification} — {e.brand} {e.model}
              </option>
            ))}
          </CampoSelecao>

          <CampoTexto
            id="hour_meter"
            rotulo="Horímetro atual (h)"
            obrigatorio
            inputMode="decimal"
            value={dados.hour_meter}
            onChange={(e) => setDados((antigo) => ({ ...antigo, hour_meter: e.target.value }))}
            erro={erros.hour_meter}
            disabled={enviando}
          />
        </div>
      )}

      <CampoTextoLongo
        id="description"
        rotulo="Descrição da ocorrência"
        obrigatorio
        placeholder="Detalhe o sintoma observado: ruídos, perda de pressão, luz de advertência..."
        maxLength={LIMITE_DESCRICAO + 50}
        value={dados.description}
        onChange={(e) => setDados((antigo) => ({ ...antigo, description: e.target.value }))}
        erro={erros.description}
        dica={`${dados.description.trim().length}/${LIMITE_DESCRICAO} caracteres`}
        disabled={enviando}
      />

      {erroEnvio && (
        <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900">
          {erroEnvio}
        </p>
      )}
      {tentou && temErros(todosErros) && <p className="text-sm text-red-700">Corrija os campos destacados para continuar.</p>}

      <div className="flex flex-col-reverse gap-3 border-t border-gray-200 pt-4 sm:flex-row sm:justify-end">
        <Botao onClick={aoCancelar} disabled={enviando}>
          {inline ? "Limpar formulário" : "Cancelar"}
        </Botao>
        <Botao type="submit" variante="primario" disabled={enviando}>
          {enviando ? "Salvando..." : ordem ? "Salvar" : "Registrar ordem de serviço"}
        </Botao>
      </div>
    </form>
  );

  if (inline) {
    return (
      <section aria-labelledby="titulo-nova-os" className="rounded-lg border border-[#bdc7b9] bg-white p-5 shadow-sm">
        <h2 id="titulo-nova-os" className="text-xl font-bold text-primary">
          Abrir nova ordem de serviço
        </h2>
        <p className="mb-4 text-sm text-[#536052]">Registro imediato de avaria ou revisão. Os dados vão direto para o painel da gerência.</p>
        {formulario}
      </section>
    );
  }

  return (
    <Modal titulo={ordem ? "Editar ordem de serviço" : "Abrir ordem de serviço"} aoFechar={enviando ? () => {} : aoCancelar}>
      {formulario}
    </Modal>
  );
}
