"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { FiDownload, FiEdit2, FiPlus, FiSearch, FiTool, FiTrash2 } from "react-icons/fi";
import CloseServiceOrderModal from "@/components/CloseServiceOrderModal";
import Aviso from "@/components/ui/Aviso";
import Botao from "@/components/ui/Botao";
import CartaoIndicador from "@/components/ui/CartaoIndicador";
import Confirmar from "@/components/ui/Confirmar";
import Selo from "@/components/ui/Selo";
import { baixarCsv } from "@/lib/csv";
import { formatCurrencyBRL } from "@/lib/formatters";
import { formatarNumero, idCurto } from "@/lib/formatar";
import { requisitar } from "@/lib/http";
import { usePermissoes } from "@/lib/permissoes";
import { opcoesPropriedades, URL_PROPRIEDADES, type Propriedade } from "@/lib/referencias";
import { useLista } from "@/lib/useLista";
import CartaoOS from "../ordens-servico/CartaoOS";
import FormOS from "../ordens-servico/FormOS";
import { podeExcluir, ROTULO_TIPO, SITUACAO_ORDEM, type OrdemServico, type StatusOrdem } from "../ordens-servico/tipos";
import AtualizarHorimetro from "./AtualizarHorimetro";
import FormEquipamento from "./FormEquipamento";
import { proximaRevisao, SITUACAO_EQUIPAMENTO, type Equipamento } from "./tipos";

type Painel =
  | { tipo: "equipamento"; item: Equipamento | null }
  | { tipo: "os"; item: OrdemServico | null; equipamentoId?: string }
  | { tipo: "excluirEquipamento"; item: Equipamento }
  | { tipo: "excluirOS"; item: OrdemServico };

const POR_PAGINA_OS = 6;
const COR_BARRA = { verde: "bg-primary", amarelo: "bg-amber-500", vermelho: "bg-red-600" };

export default function PaginaFrota() {
  const router = useRouter();
  const permissoes = usePermissoes();
  const semAcesso = !permissoes.verFrota;

  useEffect(() => {
    if (semAcesso) router.replace("/ordens-servico");
  }, [semAcesso, router]);

  if (semAcesso) return null;
  return <Frota />;
}

function Frota() {
  const permissoes = usePermissoes();
  const gerente = permissoes.perfil === "gerente";

  const equipamentos = useLista<Equipamento>("/api/equipments");
  const ordens = useLista<OrdemServico>("/api/service-orders");
  const propriedades = useLista<Propriedade>(URL_PROPRIEDADES);

  const [categoria, setCategoria] = useState("TODAS");
  const [busca, setBusca] = useState("");
  const [filtroOS, setFiltroOS] = useState<"TODAS" | StatusOrdem>("TODAS");
  const [limiteOS, setLimiteOS] = useState(POR_PAGINA_OS);
  const [painel, setPainel] = useState<Painel | null>(null);
  const [encerrando, setEncerrando] = useState<OrdemServico | null>(null);
  const [aviso, setAviso] = useState<{ tipo: "sucesso" | "erro"; texto: string } | null>(null);

  const listaEquip = equipamentos.dados;
  const listaOS = ordens.dados;

  const categorias = useMemo(() => [...new Set(listaEquip.map((e) => e.category))].sort(), [listaEquip]);
  const termo = busca.trim().toLowerCase();
  const filtrados = listaEquip
    .filter(
      (e) =>
        (categoria === "TODAS" || e.category === categoria) &&
        [e.identification, e.brand, e.model].some((t) => t.toLowerCase().includes(termo)),
    )
    .sort((a, b) => a.identification.localeCompare(b.identification));

  const osOrdenadas = [...listaOS]
    .filter((o) => filtroOS === "TODAS" || o.status === filtroOS)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

  const disponiveis = listaEquip.filter((e) => e.status === "AVAILABLE").length;
  const horasTotais = listaEquip.reduce((soma, e) => soma + e.current_hour_meter, 0);
  const custoOficina = listaOS.filter((o) => o.status === "COMPLETED").reduce((soma, o) => soma + o.total_cost, 0);
  const emAberto = listaOS.filter((o) => o.status !== "COMPLETED").length;
  const carregou = !equipamentos.carregando && !equipamentos.erro;
  const carregouOS = !ordens.carregando && !ordens.erro;

  const equipPorId = (id: string) => listaEquip.find((e) => e.id === id);
  const nomeEquip = (id: string) => equipPorId(id)?.identification ?? "Equipamento removido";
  const detalheEquip = (id: string) => {
    const e = equipPorId(id);
    return e ? `${e.brand} ${e.model}` : "";
  };

  function recarregarTudo() {
    equipamentos.recarregar();
    ordens.recarregar();
  }

  function depoisDeSalvar(mensagem: string) {
    setPainel(null);
    setAviso({ tipo: "sucesso", texto: mensagem });
    recarregarTudo();
  }

  async function excluir(url: string, mensagem: string) {
    await requisitar(url, { metodo: "DELETE" });
    setPainel(null);
    setAviso({ tipo: "sucesso", texto: mensagem });
    recarregarTudo();
  }

  function exportar() {
    baixarCsv(
      "frota.csv",
      ["Identificação", "Marca", "Modelo", "Ano", "Categoria", "Horímetro (h)", "Intervalo de revisão (h)", "Situação"],
      filtrados.map((e) => [
        e.identification,
        e.brand,
        e.model,
        e.manufacture_year,
        e.category,
        e.current_hour_meter,
        e.maintenance_interval,
        SITUACAO_EQUIPAMENTO[e.status].texto,
      ]),
    );
  }

  function acoesEquipamento(e: Equipamento) {
    return (
      <>
        {e.status === "AVAILABLE" && (
          <Botao onClick={() => setPainel({ tipo: "os", item: null, equipamentoId: e.id })} aria-label={`Abrir OS para ${e.identification}`}>
            <FiTool aria-hidden="true" /> Abrir OS
          </Botao>
        )}
        {permissoes.gerenciarFrota && (
          <>
            <Botao onClick={() => setPainel({ tipo: "equipamento", item: e })} aria-label={`Editar ${e.identification}`}>
              <FiEdit2 aria-hidden="true" /> Editar
            </Botao>
            <Botao variante="perigo" onClick={() => setPainel({ tipo: "excluirEquipamento", item: e })} aria-label={`Excluir ${e.identification}`}>
              <FiTrash2 aria-hidden="true" /> Excluir
            </Botao>
          </>
        )}
      </>
    );
  }

  function revisao(e: Equipamento) {
    const r = proximaRevisao(e, listaOS);
    if (!r) return <span className="text-xs text-[#536052]">Sem revisão registrada</span>;
    return (
      <div className="min-w-32">
        <div className="h-2 w-full rounded-full bg-gray-200" role="img" aria-label={`${Math.round(r.usado * 100)}% do intervalo usado`}>
          <div className={`h-2 rounded-full ${COR_BARRA[r.tom]}`} style={{ width: `${r.usado * 100}%` }} />
        </div>
        <p className={`mt-1 text-xs ${r.tom === "verde" ? "text-[#536052]" : r.tom === "amarelo" ? "text-amber-800" : "font-semibold text-red-700"}`}>
          {r.restante < 0 ? `Vencida há ${formatarNumero(-r.restante)} h` : `Em ${formatarNumero(r.restante)} h`}
        </p>
      </div>
    );
  }

  function acoesOS(o: OrdemServico) {
    if (!permissoes.gerenciarOrdens) return null;
    const aberta = o.status !== "COMPLETED";
    return (
      <>
        {aberta && (
          <Botao variante="primario" onClick={() => setEncerrando(o)}>
            Concluir OS
          </Botao>
        )}
        {aberta && (
          <Botao onClick={() => setPainel({ tipo: "os", item: o })} aria-label={`Editar OS ${idCurto(o.id)}`}>
            <FiEdit2 aria-hidden="true" /> Editar
          </Botao>
        )}
        {podeExcluir(o) && (
          <Botao variante="perigo" onClick={() => setPainel({ tipo: "excluirOS", item: o })} aria-label={`Excluir OS ${idCurto(o.id)}`}>
            <FiTrash2 aria-hidden="true" /> Excluir
          </Botao>
        )}
      </>
    );
  }

  const indicadores = (
    <div className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${gerente ? "xl:grid-cols-5" : "xl:grid-cols-4"}`}>
      {gerente && <CartaoIndicador titulo="Frota total cadastrada" valor={carregou ? String(listaEquip.length) : "—"} detalhe="equipamentos" />}
      <CartaoIndicador
        titulo={gerente ? "Disponíveis em campo" : "Ativos operacionais"}
        valor={carregou ? String(disponiveis) : "—"}
        detalhe={carregou ? `de ${listaEquip.length} máquinas` : undefined}
      />
      <CartaoIndicador
        titulo={gerente ? "Indisponíveis (oficina)" : "Em manutenção"}
        valor={carregou ? String(listaEquip.length - disponiveis) : "—"}
        detalhe={carregouOS ? `${emAberto} OS em andamento` : undefined}
        tom="vermelho"
      />
      <CartaoIndicador titulo="Horímetro somado da frota" valor={carregou ? `${formatarNumero(horasTotais, 1)} h` : "—"} tom="amarelo" />
      {permissoes.verCustosOrdens && (
        <CartaoIndicador
          titulo="Custo de oficina"
          valor={carregouOS ? formatCurrencyBRL(custoOficina) : "—"}
          detalhe="Peças + mão de obra das OS concluídas"
        />
      )}
    </div>
  );

  const inventario = (
    <section aria-labelledby="titulo-inventario" className="min-w-0 rounded-lg border border-[#bdc7b9] bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-[#bdc7b9] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="titulo-inventario" className="text-xl font-bold">
            Inventário de frota
          </h2>
          <Botao onClick={exportar} disabled={filtrados.length === 0}>
            <FiDownload aria-hidden="true" /> Exportar
          </Botao>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por categoria">
          {["TODAS", ...categorias].map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={categoria === c}
              onClick={() => setCategoria(c)}
              className="min-h-11 cursor-pointer rounded-lg border border-[#bdc7b9] px-3 text-sm font-medium aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-white md:min-h-9"
            >
              {c === "TODAS" ? `Todos (${listaEquip.length})` : `${c} (${listaEquip.filter((e) => e.category === c).length})`}
            </button>
          ))}
        </div>

        <div className="flex min-h-11 items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 focus-within:border-green-700 focus-within:ring-2 focus-within:ring-green-100">
          <FiSearch className="shrink-0 text-[#536052]" aria-hidden="true" />
          <input
            type="text"
            inputMode="search"
            aria-label="Buscar equipamento"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por identificação, marca ou modelo"
            className="min-w-0 flex-1 bg-transparent py-2 text-base outline-none"
          />
        </div>
      </div>

      {equipamentos.carregando && <p className="p-6 text-center text-sm text-[#536052]">Carregando equipamentos...</p>}
      {equipamentos.erro && (
        <div className="p-4">
          <Aviso tipo="erro">{equipamentos.erro}</Aviso>
        </div>
      )}
      {carregou && filtrados.length === 0 && (
        <p className="p-6 text-center text-sm text-[#536052]">
          {listaEquip.length === 0 ? "Nenhum equipamento cadastrado." : "Nenhum equipamento encontrado para este filtro."}
        </p>
      )}

      {carregou && filtrados.length > 0 && (
        <>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#f1f0ed] text-xs text-[#536052] uppercase">
                <tr>
                  <th scope="col" className="px-4 py-3">Equipamento</th>
                  <th scope="col" className="px-4 py-3">Categoria</th>
                  <th scope="col" className="px-4 py-3 text-right">Horímetro</th>
                  <th scope="col" className="px-4 py-3">Próxima revisão</th>
                  <th scope="col" className="px-4 py-3">Situação</th>
                  <th scope="col" className="px-4 py-3">Ações</th>
                </tr>
              </thead>
              <tbody>
                {filtrados.map((e) => (
                  <tr key={e.id} className={`border-t border-[#e4e2df] ${e.status === "UNAVAILABLE" ? "bg-red-50/60" : ""}`}>
                    <th scope="row" className="px-4 py-3 font-semibold">
                      {e.identification}
                      <span className="block text-xs font-normal text-[#536052]">
                        {e.brand} {e.model} · {e.manufacture_year}
                      </span>
                    </th>
                    <td className="px-4 py-3">{e.category}</td>
                    <td className="px-4 py-3 text-right font-semibold whitespace-nowrap">{formatarNumero(e.current_hour_meter)} h</td>
                    <td className="px-4 py-3">{revisao(e)}</td>
                    <td className="px-4 py-3">
                      <Selo {...SITUACAO_EQUIPAMENTO[e.status]} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-2">{acoesEquipamento(e)}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="divide-y divide-[#e4e2df] md:hidden">
            {filtrados.map((e) => (
              <li key={e.id} className="flex flex-col gap-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold break-words">{e.identification}</p>
                    <p className="text-xs text-[#536052]">
                      {e.category} · {e.brand} {e.model} · {e.manufacture_year}
                    </p>
                  </div>
                  <Selo {...SITUACAO_EQUIPAMENTO[e.status]} />
                </div>
                <p className="text-sm">
                  Horímetro: <strong>{formatarNumero(e.current_hour_meter)} h</strong>
                </p>
                {revisao(e)}
                <div className="flex flex-wrap gap-2">{acoesEquipamento(e)}</div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );

  const secaoOS = (
    <section aria-labelledby="titulo-os" className="min-w-0">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 id="titulo-os" className="text-xl font-bold">
          Ordens de serviço
          {carregouOS && <span className="ml-2 rounded-full bg-[#e4e2df] px-2 py-1 align-middle text-xs font-semibold">{osOrdenadas.length}</span>}
        </h2>
        <label className="flex items-center gap-2 text-sm">
          Filtrar por
          <select
            value={filtroOS}
            onChange={(e) => {
              setFiltroOS(e.target.value as typeof filtroOS);
              setLimiteOS(POR_PAGINA_OS);
            }}
            className="min-h-11 rounded-lg border border-gray-300 bg-white px-3 md:min-h-9"
          >
            <option value="TODAS">Todas as OS</option>
            {(Object.keys(SITUACAO_ORDEM) as StatusOrdem[]).map((s) => (
              <option key={s} value={s}>
                {SITUACAO_ORDEM[s].texto}
              </option>
            ))}
          </select>
        </label>
      </div>

      {ordens.carregando && <p className="text-sm text-[#536052]">Carregando ordens de serviço...</p>}
      {ordens.erro && <Aviso tipo="erro">{ordens.erro}</Aviso>}
      {carregouOS && osOrdenadas.length === 0 && (
        <p className="rounded-lg border border-dashed border-[#bdc7b9] bg-white p-6 text-center text-sm text-[#536052]">Nenhuma ordem de serviço encontrada.</p>
      )}

      <div className={`grid grid-cols-1 gap-4 ${gerente ? "" : "md:grid-cols-2 xl:grid-cols-3"}`}>
        {osOrdenadas.slice(0, limiteOS).map((o) => (
          <CartaoOS key={o.id} ordem={o} equipamento={nomeEquip(o.equipment_id)} detalhe={detalheEquip(o.equipment_id)} mostrarCustos={permissoes.verCustosOrdens}>
            {acoesOS(o)}
          </CartaoOS>
        ))}
      </div>
      {osOrdenadas.length > limiteOS && (
        <div className="mt-4 text-center">
          <Botao onClick={() => setLimiteOS((n) => n + POR_PAGINA_OS)}>Mostrar mais ({osOrdenadas.length - limiteOS})</Botao>
        </div>
      )}
    </section>
  );

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-wide text-[#536052] uppercase">{gerente ? "Máquinas e oficina" : "Operações agrícolas"}</p>
          <h1 className="text-2xl font-bold text-primary md:text-3xl">
            {gerente ? "Gestão de Frota e Ordens de Serviço" : "Frota de Maquinários e Gestão de Manutenção"}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[#536052]">Acompanhe horímetros, revisões e ordens de serviço dos equipamentos.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Botao onClick={() => setPainel({ tipo: "os", item: null })}>
            <FiTool aria-hidden="true" /> Abrir ordem de serviço
          </Botao>
          {permissoes.gerenciarFrota && (
            <Botao variante="primario" onClick={() => setPainel({ tipo: "equipamento", item: null })}>
              <FiPlus aria-hidden="true" /> Cadastrar equipamento
            </Botao>
          )}
        </div>
      </header>

      {aviso && (
        <Aviso tipo={aviso.tipo} aoFechar={() => setAviso(null)}>
          {aviso.texto}
        </Aviso>
      )}

      {indicadores}

      {gerente ? (
        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[3fr_2fr]">
          <div className="flex min-w-0 flex-col gap-6">
            {inventario}
            <AtualizarHorimetro equipamentos={listaEquip} aoAtualizar={equipamentos.recarregar} />
          </div>
          {secaoOS}
        </div>
      ) : (
        <>
          {inventario}
          {secaoOS}
          <AtualizarHorimetro equipamentos={listaEquip} aoAtualizar={equipamentos.recarregar} />
        </>
      )}

      {painel?.tipo === "equipamento" && (
        <FormEquipamento
          equipamento={painel.item}
          propriedades={opcoesPropriedades(propriedades.dados)}
          carregandoPropriedades={propriedades.carregando}
          aoCancelar={() => setPainel(null)}
          aoSalvar={depoisDeSalvar}
        />
      )}
      {painel?.tipo === "os" && (
        <FormOS
          ordem={painel.item}
          equipamentos={listaEquip}
          equipamentoInicial={painel.equipamentoId}
          aoCancelar={() => setPainel(null)}
          aoSalvar={depoisDeSalvar}
        />
      )}
      {painel?.tipo === "excluirEquipamento" && (
        <Confirmar
          titulo="Excluir equipamento"
          mensagem={`Excluir ${painel.item.identification}? Esta ação não pode ser desfeita.`}
          textoConfirmar="Excluir"
          perigo
          aoConfirmar={() => excluir(`/api/equipments/${painel.item.id}`, `${painel.item.identification} foi excluído.`)}
          aoCancelar={() => setPainel(null)}
        />
      )}
      {painel?.tipo === "excluirOS" && (
        <Confirmar
          titulo="Excluir ordem de serviço"
          mensagem={`Excluir a OS #${idCurto(painel.item.id)} (${ROTULO_TIPO[painel.item.maintenance_type]})? O equipamento volta a ficar disponível.`}
          textoConfirmar="Excluir"
          perigo
          aoConfirmar={() => excluir(`/api/service-orders/${painel.item.id}`, "Ordem de serviço excluída.")}
          aoCancelar={() => setPainel(null)}
        />
      )}

      {encerrando && (
        <CloseServiceOrderModal
          isOpen
          serviceOrderId={encerrando.id}
          equipmentName={nomeEquip(encerrando.equipment_id)}
          onClose={() => setEncerrando(null)}
          onSuccess={() => {
            setEncerrando(null);
            setAviso({ tipo: "sucesso", texto: "Ordem de serviço encerrada. O equipamento está disponível novamente." });
            recarregarTudo();
          }}
        />
      )}
    </div>
  );
}
