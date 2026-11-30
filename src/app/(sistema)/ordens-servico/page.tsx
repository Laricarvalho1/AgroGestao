"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Aviso from "@/components/ui/Aviso";
import AtualizarHorimetro from "../frota/AtualizarHorimetro";
import type { Equipamento } from "../frota/tipos";
import { usePermissoes } from "@/lib/permissoes";
import { useLista } from "@/lib/useLista";
import CartaoOS from "./CartaoOS";
import FormOS from "./FormOS";
import { ROTULO_TIPO, type OrdemServico, type TipoManutencao } from "./tipos";

export default function PaginaOrdensServico() {
  const router = useRouter();
  const { perfil } = usePermissoes();
  const operador = perfil === "operador";

  // Admin e Gerente acompanham as OS dentro da tela de Frota
  useEffect(() => {
    if (!operador) router.replace("/frota");
  }, [operador, router]);

  if (!operador) return null;
  return <VisaoOperador />;
}

function VisaoOperador() {
  const equipamentos = useLista<Equipamento>("/api/equipments");
  const ordens = useLista<OrdemServico>("/api/service-orders");

  const [filtro, setFiltro] = useState<"TODAS" | TipoManutencao>("TODAS");
  const [aviso, setAviso] = useState("");
  const [versaoForm, setVersaoForm] = useState(0); // troca a chave para limpar o formulário

  const lista = equipamentos.dados;
  const visiveis = [...ordens.dados]
    .filter((o) => filtro === "TODAS" || o.maintenance_type === filtro)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  const contar = (tipo: TipoManutencao) => ordens.dados.filter((o) => o.maintenance_type === tipo).length;

  const equipamentoDe = (id: string) => lista.find((e) => e.id === id);

  const filtros: { valor: "TODAS" | TipoManutencao; texto: string }[] = [
    { valor: "TODAS", texto: `Todas as OS (${ordens.dados.length})` },
    { valor: "PREVENTIVE", texto: `${ROTULO_TIPO.PREVENTIVE}s (${contar("PREVENTIVE")})` },
    { valor: "CORRECTIVE", texto: `${ROTULO_TIPO.CORRECTIVE}s (${contar("CORRECTIVE")})` },
  ];

  return (
    <div className="flex flex-col gap-6">
      <header>
        <p className="text-xs font-semibold tracking-wide text-[#536052] uppercase">Operações de campo</p>
        <h1 className="text-2xl font-bold text-primary md:text-3xl">Ordens de Serviço e Manutenção de Equipamentos</h1>
        <p className="mt-1 max-w-2xl text-sm text-[#536052]">Registre leituras de horímetro e abra ordens de serviço preventivas ou corretivas.</p>
      </header>

      {aviso && (
        <Aviso tipo="sucesso" aoFechar={() => setAviso("")}>
          {aviso}
        </Aviso>
      )}
      {equipamentos.erro && <Aviso tipo="erro">{equipamentos.erro}</Aviso>}

      <AtualizarHorimetro equipamentos={lista} aoAtualizar={equipamentos.recarregar} />

      <section aria-labelledby="titulo-andamento">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 id="titulo-andamento" className="text-xl font-bold">
            Ordens de serviço
          </h2>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por tipo">
            {filtros.map((f) => (
              <button
                key={f.valor}
                type="button"
                aria-pressed={filtro === f.valor}
                onClick={() => setFiltro(f.valor)}
                className="min-h-11 cursor-pointer rounded-lg border border-[#bdc7b9] bg-white px-3 text-sm font-medium aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-white md:min-h-9"
              >
                {f.texto}
              </button>
            ))}
          </div>
        </div>

        {ordens.carregando && <p className="text-sm text-[#536052]">Carregando ordens de serviço...</p>}
        {ordens.erro && <Aviso tipo="erro">{ordens.erro}</Aviso>}
        {!ordens.carregando && !ordens.erro && visiveis.length === 0 && (
          <p className="rounded-lg border border-dashed border-[#bdc7b9] bg-white p-6 text-center text-sm text-[#536052]">Nenhuma ordem de serviço encontrada.</p>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visiveis.map((o) => {
            const e = equipamentoDe(o.equipment_id);
            return (
              <CartaoOS
                key={o.id}
                ordem={o}
                equipamento={e?.identification ?? "Equipamento removido"}
                detalhe={e ? `${e.brand} ${e.model}` : ""}
                mostrarCustos={false}
              />
            );
          })}
        </div>
      </section>

      <FormOS
        key={versaoForm}
        inline
        ordem={null}
        equipamentos={lista}
        aoCancelar={() => setVersaoForm((v) => v + 1)}
        aoSalvar={(mensagem) => {
          setAviso(mensagem);
          setVersaoForm((v) => v + 1);
          equipamentos.recarregar();
          ordens.recarregar();
        }}
      />
    </div>
  );
}
