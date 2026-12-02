"use client";

import { useState } from "react";
import { FiCheck, FiDownload, FiEdit2, FiCheckCircle, FiDollarSign, FiFileText, FiPlus, FiSearch, FiTrash2, FiXCircle } from "react-icons/fi";
import Aviso from "@/components/ui/Aviso";
import Botao from "@/components/ui/Botao";
import CartaoIndicador from "@/components/ui/CartaoIndicador";
import Confirmar from "@/components/ui/Confirmar";
import SemAcesso from "@/components/ui/SemAcesso";
import Selo from "@/components/ui/Selo";
import { baixarCsv } from "@/lib/csv";
import { formatCurrencyBRL, formatDateBR } from "@/lib/formatters";
import { formatarNumero, formatarPrecoUnitario, idCurto } from "@/lib/formatar";
import { requisitar } from "@/lib/http";
import { usePermissoes } from "@/lib/permissoes";
import { opcoesPropriedades, opcoesSafras, rotuloDe, URL_CULTURAS, URL_PROPRIEDADES, URL_SAFRAS, URL_TALHOES, type Cultura, type Propriedade, type Safra, type Talhao } from "@/lib/referencias";
import { useLista } from "@/lib/useLista";
import Comprovante from "./Comprovante";
import FormContrato from "./FormContrato";
import PainelSaldo from "./PainelSaldo";
import { SITUACAO_CONTRATO, SITUACAO_RECEITA, type Contrato, type LancamentoReceita, type StatusContrato } from "./tipos";

type Acao =
    | { tipo: "form"; contrato: Contrato | null }
    | { tipo: "confirmar" | "cancelar" | "excluir" | "comprovante" | "receita" | "receber"; contrato: Contrato };

const POR_PAGINA = 8;
const ESTILO_FILTRO = "min-h-11 rounded-lg border border-[#bdc7b9] bg-white px-3 py-2 text-base md:min-h-9";

export default function PaginaContratos() {
  const { verContratos } = usePermissoes();
  if (!verContratos) return <SemAcesso tela="Contratos e Vendas" />;
  return <Contratos />;
}

function Contratos() {
  const contratos = useLista<Contrato>("/api/sales-contracts");
  const lancamentos = useLista<LancamentoReceita>("/api/financial");
  const propriedades = useLista<Propriedade>(URL_PROPRIEDADES);
  const safras = useLista<Safra>(URL_SAFRAS);
  const culturas = useLista<Cultura>(URL_CULTURAS);
  const talhoes = useLista<Talhao>(URL_TALHOES);

  const [safraSaldo, setSafraSaldo] = useState("");
  const [busca, setBusca] = useState("");
  const [situacao, setSituacao] = useState<"TODOS" | StatusContrato>("TODOS");
  const [filtroProp, setFiltroProp] = useState("");
  const [filtroSafra, setFiltroSafra] = useState("");
  const [de, setDe] = useState("");
  const [ate, setAte] = useState("");
  const [pagina, setPagina] = useState(1);
  const [versaoSaldo, setVersaoSaldo] = useState(0);
  const [aviso, setAviso] = useState<{ tipo: "sucesso" | "erro"; texto: string } | null>(null);
  const [acao, setAcao] = useState<Acao | null>(null);

  const opcoesProp = opcoesPropriedades(propriedades.dados);
  const opcoesSafra = opcoesSafras(safras.dados, culturas.dados, talhoes.dados);
  const carregandoSafras = safras.carregando || culturas.carregando || talhoes.carregando;

  const periodoInvalido = de !== "" && ate !== "" && de > ate;
  const termo = busca.trim().toLowerCase();
  const filtrados = contratos.dados
      .filter(
          (c) =>
              (situacao === "TODOS" || c.status === situacao) &&
              (c.buyer.toLowerCase().includes(termo) || idCurto(c.id).toLowerCase().includes(termo)) &&
              (!filtroProp || c.property_id === filtroProp) &&
              (!filtroSafra || c.harvest_id === filtroSafra) &&
              (!de || c.contract_date >= de) &&
              (!ate || c.contract_date <= ate),
      )
      .sort((a, b) => b.contract_date.localeCompare(a.contract_date));

  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA));
  const paginaAtual = Math.min(pagina, totalPaginas);
  const visiveis = filtrados.slice((paginaAtual - 1) * POR_PAGINA, paginaAtual * POR_PAGINA);

  const carregou = !contratos.carregando && !contratos.erro;
  const doStatus = (s: StatusContrato) => contratos.dados.filter((c) => c.status === s);
  const soma = (lista: Contrato[]) => lista.reduce((total, c) => total + c.total_amount, 0);

  const receitaDe = (c: Contrato) => lancamentos.dados.find((l) => l.contract_id === c.id);
  const nome = (c: Contrato) => `#${idCurto(c.id)} (${c.buyer})`;
  const origem = (c: Contrato) => [rotuloDe(opcoesSafra, c.harvest_id), rotuloDe(opcoesProp, c.property_id)].filter(Boolean).join(" · ");

  const nomeProp = (id: string) => rotuloDe(opcoesProp, id) ?? `Propriedade #${idCurto(id)}`;
  const nomeSafra = (id: string) => rotuloDe(opcoesSafra, id) ?? `Safra #${idCurto(id)}`;
  const idsUnicos = (campo: "property_id" | "harvest_id") => [...new Set(contratos.dados.map((c) => c[campo]))];

  function filtrar(aplicar: () => void) {
    aplicar();
    setPagina(1);
  }

  function finalizar(mensagem: string) {
    setAcao(null);
    setAviso({ tipo: "sucesso", texto: mensagem });
    contratos.recarregar();
    lancamentos.recarregar();
    setVersaoSaldo((v) => v + 1);
  }

  async function executar(url: string, metodo: "POST" | "PATCH" | "DELETE", mensagem: string, corpo?: unknown) {
    await requisitar(url, { metodo, corpo });
    finalizar(mensagem);
  }

  function exportar() {
    baixarCsv(
        "contratos-de-venda.csv",
        ["Contrato", "Data", "Comprador", "CPF/CNPJ", "Quantidade", "Unidade", "Preço unitário", "Valor total", "Condição de pagamento", "Situação", "Receita"],
        filtrados.map((c) => [
          idCurto(c.id),
          formatDateBR(c.contract_date),
          c.buyer,
          c.tax_id ?? "",
          c.quantity,
          c.unit,
          c.unit_price,
          c.total_amount,
          c.payment_terms,
          SITUACAO_CONTRATO[c.status].texto,
          receitaDe(c)?.receipt_status ? SITUACAO_RECEITA[receitaDe(c)!.receipt_status!].texto : "",
        ]),
    );
  }

  function selaReceita(c: Contrato) {
    const l = receitaDe(c);
    if (!l?.receipt_status) return null;
    const { texto, tom } = SITUACAO_RECEITA[l.receipt_status];
    return (
        <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[#536052]">
          Receita: <Selo tom={tom} texto={texto} />
          {l.received_at && <span>em {formatDateBR(l.received_at)}</span>}
        </span>
    );
  }

  function acoes(c: Contrato) {
    const pendente = c.status === "PENDING";
    const ativo = c.status !== "CANCELLED";
    return (
        <div className="flex flex-wrap gap-2">
          {pendente && (
              <Botao variante="primario" onClick={() => setAcao({ tipo: "confirmar", contrato: c })}>
                <FiCheck aria-hidden="true" /> Confirmar
              </Botao>
          )}
          {pendente && (
              <Botao onClick={() => setAcao({ tipo: "form", contrato: c })} aria-label={`Editar contrato ${nome(c)}`}>
                <FiEdit2 aria-hidden="true" /> Editar
              </Botao>
          )}
          {ativo && (
              <Botao variante="perigo" onClick={() => setAcao({ tipo: "cancelar", contrato: c })} aria-label={`Cancelar contrato ${nome(c)}`}>
                <FiXCircle aria-hidden="true" /> Cancelar
              </Botao>
          )}
          {pendente && (
              <Botao variante="perigo" onClick={() => setAcao({ tipo: "excluir", contrato: c })} aria-label={`Excluir contrato ${nome(c)}`}>
                <FiTrash2 aria-hidden="true" /> Excluir
              </Botao>
          )}
          {c.status === "CONFIRMED" && !receitaDe(c) && !lancamentos.carregando && (
              <Botao onClick={() => setAcao({ tipo: "receita", contrato: c })} aria-label={`Lançar receita do contrato ${nome(c)}`}>
                <FiDollarSign aria-hidden="true" /> Lançar receita
              </Botao>
          )}
          {receitaDe(c)?.receipt_status === "TO_RECEIVE" && (
              <Botao onClick={() => setAcao({ tipo: "receber", contrato: c })} aria-label={`Registrar recebimento do contrato ${nome(c)}`}>
                <FiCheckCircle aria-hidden="true" /> Registrar recebimento
              </Botao>
          )}
          {c.status === "CONFIRMED" && (
              <Botao onClick={() => setAcao({ tipo: "comprovante", contrato: c })} aria-label={`Emitir comprovante do contrato ${nome(c)}`}>
                <FiFileText aria-hidden="true" /> Comprovante
              </Botao>
          )}
        </div>
    );
  }

  return (
      <div className="mx-auto flex min-w-0 max-w-[1440px] flex-col gap-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-wide text-[#536052] uppercase">Módulo comercial</p>
            <h1 className="text-2xl font-bold text-primary md:text-3xl">Contratos, Vendas e Comercialização da Safra</h1>
            <p className="mt-1 max-w-2xl text-sm text-[#536052]">Registre contratos de venda e acompanhe o saldo físico disponível para novas vendas.</p>
          </div>
          <Botao variante="primario" onClick={() => setAcao({ tipo: "form", contrato: null })}>
            <FiPlus aria-hidden="true" /> Novo contrato de venda
          </Botao>
        </header>

        {aviso && (
            <Aviso tipo={aviso.tipo} aoFechar={() => setAviso(null)}>
              {aviso.texto}
            </Aviso>
        )}

        <PainelSaldo safras={opcoesSafra} carregandoSafras={carregandoSafras} harvestId={safraSaldo} aoMudar={setSafraSaldo} versao={versaoSaldo} />

        <section aria-label="Indicadores" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <CartaoIndicador titulo="Receita contratada" valor={carregou ? formatCurrencyBRL(soma(doStatus("CONFIRMED"))) : "—"} detalhe="Contratos confirmados" />
          <CartaoIndicador
              titulo="Aguardando confirmação"
              valor={carregou ? String(doStatus("PENDING").length) : "—"}
              detalhe={carregou ? formatCurrencyBRL(soma(doStatus("PENDING"))) : undefined}
              tom="amarelo"
          />
          <CartaoIndicador titulo="Contratos confirmados" valor={carregou ? String(doStatus("CONFIRMED").length) : "—"} />
          <CartaoIndicador titulo="Contratos cancelados" valor={carregou ? String(doStatus("CANCELLED").length) : "—"} tom="vermelho" />
        </section>

        <section aria-labelledby="titulo-carteira" className="overflow-hidden rounded-lg border border-[#bdc7b9] bg-white shadow-sm">
          <div className="flex flex-col gap-3 border-b border-[#bdc7b9] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="titulo-carteira" className="text-xl font-bold">
                Carteira de contratos
                {carregou && <span className="ml-2 rounded-full bg-[#e4e2df] px-2 py-1 align-middle text-xs font-semibold">{filtrados.length}</span>}
              </h2>
              <Botao onClick={exportar} disabled={filtrados.length === 0}>
                <FiDownload aria-hidden="true" /> Exportar CSV
              </Botao>
            </div>

            <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por situação">
              {(["TODOS", "PENDING", "CONFIRMED", "CANCELLED"] as const).map((s) => (
                  <button
                      key={s}
                      type="button"
                      aria-pressed={situacao === s}
                      onClick={() => filtrar(() => setSituacao(s))}
                      className="min-h-11 cursor-pointer rounded-lg border border-[#bdc7b9] px-3 text-sm font-medium aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-white md:min-h-9"
                  >
                    {s === "TODOS" ? "Todos" : SITUACAO_CONTRATO[s].texto + "s"}
                  </button>
              ))}
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <div className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg border border-[#bdc7b9] bg-white px-3 focus-within:border-primary sm:max-w-xs md:min-h-9">
                <FiSearch className="shrink-0 text-[#536052]" aria-hidden="true" />
                <input
                    type="text"
                    inputMode="search"
                    aria-label="Buscar por comprador ou número do contrato"
                    placeholder="Buscar comprador ou nº do contrato"
                    value={busca}
                    onChange={(e) => filtrar(() => setBusca(e.target.value))}
                    className="min-w-0 flex-1 bg-transparent py-2 text-base outline-none"
                />
              </div>
              <label className="flex items-center gap-2 text-sm">
                Propriedade
                <select value={filtroProp} onChange={(e) => filtrar(() => setFiltroProp(e.target.value))} className={`${ESTILO_FILTRO} max-w-48`}>
                  <option value="">Todas</option>
                  {idsUnicos("property_id").map((id) => (
                      <option key={id} value={id}>{nomeProp(id)}</option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-2 text-sm">
                Safra
                <select value={filtroSafra} onChange={(e) => filtrar(() => setFiltroSafra(e.target.value))} className={`${ESTILO_FILTRO} max-w-48`}>
                  <option value="">Todas</option>
                  {idsUnicos("harvest_id").map((id) => (
                      <option key={id} value={id}>{nomeSafra(id)}</option>
                  ))}
                </select>
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="filtro-de" className="text-sm">De:</label>
                <input id="filtro-de" type="date" value={de} onChange={(e) => filtrar(() => setDe(e.target.value))} className={ESTILO_FILTRO} />
                <label htmlFor="filtro-ate" className="text-sm">até:</label>
                <input id="filtro-ate" type="date" value={ate} onChange={(e) => filtrar(() => setAte(e.target.value))} className={ESTILO_FILTRO} />
              </div>
            </div>
            {periodoInvalido && <p className="text-sm text-red-700">A data inicial não pode ser maior que a data final.</p>}
          </div>

          {contratos.carregando && <p className="p-6 text-sm text-[#536052]">Carregando contratos...</p>}
          {contratos.erro && (
              <div className="flex flex-col items-start gap-3 p-4">
                <Aviso tipo="erro">{contratos.erro}</Aviso>
                <Botao onClick={contratos.recarregar}>Tentar novamente</Botao>
              </div>
          )}
          {carregou && filtrados.length === 0 && (
              <p className="p-6 text-sm text-[#536052]">
                {contratos.dados.length === 0 ? "Nenhum contrato registrado ainda." : "Nenhum contrato encontrado para os filtros."}
              </p>
          )}

          {carregou && filtrados.length > 0 && (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#f1f0ed] text-xs tracking-wide text-[#536052] uppercase">
                    <tr>
                      <th scope="col" className="px-4 py-3">Contrato</th>
                      <th scope="col" className="px-4 py-3">Comprador</th>
                      <th scope="col" className="px-4 py-3 text-right">Quantidade</th>
                      <th scope="col" className="px-4 py-3 text-right">Preço unitário</th>
                      <th scope="col" className="px-4 py-3 text-right">Valor total</th>
                      <th scope="col" className="px-4 py-3">Data</th>
                      <th scope="col" className="px-4 py-3">Situação</th>
                      <th scope="col" className="px-4 py-3">Ações</th>
                    </tr>
                    </thead>
                    <tbody>
                    {visiveis.map((c) => (
                        <tr key={c.id} className="border-t border-[#e4e2df] align-top">
                          <td className="px-4 py-3 font-semibold">#{idCurto(c.id)}</td>
                          <td className="px-4 py-3">
                            {c.buyer}
                            {origem(c) && <span className="block text-xs text-[#536052]">{origem(c)}</span>}
                            <span className="block text-xs text-[#536052]">Pagamento: {c.payment_terms}</span>
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">{formatarNumero(c.quantity, 3)} {c.unit}</td>
                          <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">{formatarPrecoUnitario(c.unit_price)}</td>
                          <td className="px-4 py-3 text-right font-semibold whitespace-nowrap tabular-nums">{formatCurrencyBRL(c.total_amount)}</td>
                          <td className="px-4 py-3 whitespace-nowrap">{formatDateBR(c.contract_date)}</td>
                          <td className="px-4 py-3">
                            <Selo {...SITUACAO_CONTRATO[c.status]} />
                            {selaReceita(c)}
                            {c.status === "CANCELLED" && c.cancellation_reason && (
                                <span className="mt-1 block max-w-48 text-xs break-words text-[#536052]">Motivo: {c.cancellation_reason}</span>
                            )}
                          </td>
                          <td className="px-4 py-3">{acoes(c)}</td>
                        </tr>
                    ))}
                    </tbody>
                  </table>
                </div>

                <ul className="flex flex-col gap-3 p-4 md:hidden">
                  {visiveis.map((c) => (
                      <li key={c.id} className="rounded-lg border border-[#bdc7b9] p-4">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold break-words">{c.buyer}</p>
                            <p className="text-sm text-[#536052]">#{idCurto(c.id)} · {formatDateBR(c.contract_date)}</p>
                          </div>
                          <div className="flex flex-col items-end gap-1">
                            <Selo {...SITUACAO_CONTRATO[c.status]} />
                            {selaReceita(c)}
                          </div>
                        </div>
                        <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                          <div><dt className="text-xs text-[#536052]">Quantidade</dt><dd>{formatarNumero(c.quantity, 3)} {c.unit}</dd></div>
                          <div><dt className="text-xs text-[#536052]">Preço unitário</dt><dd>{formatarPrecoUnitario(c.unit_price)}</dd></div>
                          <div><dt className="text-xs text-[#536052]">Valor total</dt><dd className="font-semibold">{formatCurrencyBRL(c.total_amount)}</dd></div>
                          <div><dt className="text-xs text-[#536052]">Pagamento</dt><dd>{c.payment_terms}</dd></div>
                        </dl>
                        {c.status === "CANCELLED" && c.cancellation_reason && (
                            <p className="mt-3 text-sm break-words text-[#536052]">Motivo do cancelamento: {c.cancellation_reason}</p>
                        )}
                        <div className="mt-4">{acoes(c)}</div>
                      </li>
                  ))}
                </ul>

                <nav aria-label="Paginação" className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e4e2df] p-4 text-sm text-[#536052]">
                  <p>
                    Mostrando {visiveis.length} de {filtrados.length} contratos
                  </p>
                  <div className="flex items-center gap-2">
                    <Botao onClick={() => setPagina(paginaAtual - 1)} disabled={paginaAtual <= 1}>Anterior</Botao>
                    <span aria-live="polite">Página {paginaAtual} de {totalPaginas}</span>
                    <Botao onClick={() => setPagina(paginaAtual + 1)} disabled={paginaAtual >= totalPaginas}>Próxima</Botao>
                  </div>
                </nav>
              </>
          )}
        </section>

        {acao?.tipo === "form" && (
            <FormContrato
                contrato={acao.contrato}
                propriedades={opcoesProp}
                carregandoPropriedades={propriedades.carregando}
                safras={opcoesSafra}
                carregandoSafras={carregandoSafras}
                safraInicial={safraSaldo}
                aoCancelar={() => setAcao(null)}
                aoSalvar={finalizar}
            />
        )}
        {acao?.tipo === "confirmar" && (
            <Confirmar
                titulo="Confirmar contrato"
                mensagem={`Confirmar o contrato ${nome(acao.contrato)}, de ${formatarNumero(acao.contrato.quantity, 3)} ${acao.contrato.unit} no valor de ${formatCurrencyBRL(acao.contrato.total_amount)}? A quantidade será abatida do saldo da safra e o contrato não poderá mais ser editado.`}
                textoConfirmar="Confirmar contrato"
                aoConfirmar={() => executar(`/api/sales-contracts/${acao.contrato.id}/confirm`, "POST", `Contrato ${nome(acao.contrato)} confirmado.`)}
                aoCancelar={() => setAcao(null)}
            />
        )}
        {acao?.tipo === "cancelar" && (
            <Confirmar
                titulo="Cancelar contrato"
                mensagem={`Cancelar o contrato ${nome(acao.contrato)}? Ele continuará disponível para consulta como Cancelado.`}
                textoConfirmar="Cancelar contrato"
                perigo
                rotuloMotivo="Justificativa do cancelamento"
                aoConfirmar={(motivo) => executar(`/api/sales-contracts/${acao.contrato.id}/cancel`, "POST", `Contrato ${nome(acao.contrato)} cancelado.`, { reason: motivo })}
                aoCancelar={() => setAcao(null)}
            />
        )}
        {acao?.tipo === "excluir" && (
            <Confirmar
                titulo="Excluir contrato"
                mensagem={`Excluir o contrato pendente ${nome(acao.contrato)}? Esta ação não pode ser desfeita.`}
                textoConfirmar="Excluir"
                perigo
                aoConfirmar={() => executar(`/api/sales-contracts/${acao.contrato.id}`, "DELETE", `Contrato ${nome(acao.contrato)} excluído.`)}
                aoCancelar={() => setAcao(null)}
            />
        )}
        {acao?.tipo === "receita" && (
            <Confirmar
                titulo="Lançar receita"
                mensagem={`Lançar no financeiro a receita de ${formatCurrencyBRL(acao.contrato.total_amount)} do contrato ${nome(acao.contrato)}? Cada contrato só pode gerar um lançamento.`}
                textoConfirmar="Lançar receita"
                aoConfirmar={() => executar("/api/financial", "POST", `Receita do contrato ${nome(acao.contrato)} lançada no financeiro.`, { contract_id: acao.contrato.id })}
                aoCancelar={() => setAcao(null)}
            />
        )}
        {acao?.tipo === "receber" && (
            <Confirmar
                titulo="Registrar recebimento"
                mensagem={`Confirmar que o valor de ${formatCurrencyBRL(acao.contrato.total_amount)} do contrato ${nome(acao.contrato)} foi recebido? A mesma receita será atualizada para Recebida, com a data de hoje.`}
                textoConfirmar="Registrar recebimento"
                aoConfirmar={() => executar(`/api/financial/${receitaDe(acao.contrato)?.id}/receive`, "PATCH", `Recebimento do contrato ${nome(acao.contrato)} registrado.`, {})}
                aoCancelar={() => setAcao(null)}
            />
        )}
        {acao?.tipo === "comprovante" && (
            <Comprovante
                contrato={acao.contrato}
                propriedade={nomeProp(acao.contrato.property_id)}
                safra={nomeSafra(acao.contrato.harvest_id)}
                aoFechar={() => setAcao(null)}
            />
        )}
      </div>
  );
}