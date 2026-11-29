"use client";
import { FiAlertTriangle, FiPlus, FiSliders, FiTrash2, FiLock, FiDollarSign, FiLayers, FiEye, FiEdit2, FiDownload } from "react-icons/fi";
import { useState, useEffect } from "react";

type StatusDoInsumo = "Normal" | "Reposição Necessária" | "Bloqueado" | "Inativo";

interface InsumoApi {
    id: string;
    name: string;
    category: "SEED" | "FERTILIZER" | "CROP_PROTECTION";
    unit: "kg" | "L" | "un";
    balance: number;
    average_cost: number;
    total_value: number;
    min_stock: number;
    status: "NORMAL" | "REPLENISH";
    active: boolean;
}

interface LoteApi {
    id: string;
    lot_number: string | null;
    expiry_date: string | null;
    balance: number;
    status: "NORMAL" | "EXPIRING" | "EXPIRED";
}

interface AlertaLoteApi {
    supply_id: string;
    supply_name: string;
    unit: string;
    lot_id: string;
    lot_number: string | null;
    expiry_date: string;
    balance: number;
}

interface AlertasApi {
    replenish: InsumoApi[];
    expiring_lots: AlertaLoteApi[];
    expired_lots: AlertaLoteApi[];
}

interface MovimentacaoApi {
    id: string;
    type: "PURCHASE_IN" | "FIELD_APPLICATION_OUT" | "INVENTORY_ADJUSTMENT" | "LOSS_DISPOSAL";
    quantity: number;
    resulting_balance: number;
    unit_cost: number;
    movement_date: string;
    lot_number: string | null;
    user_name: string;
    reason: string | null;
}

interface HistoricoApi {
    items: MovimentacaoApi[];
    total: number;
    page: number;
    page_size: number;
}

const tiposMovimentacao = {
    PURCHASE_IN: "Entrada",
    FIELD_APPLICATION_OUT: "Consumo em manejo",
    INVENTORY_ADJUSTMENT: "Ajuste de inventário",
    LOSS_DISPOSAL: "Perda / descarte"
};

interface Insumo {
    id: string;
    nome_do_insumo: string;
    categoria: string;
    unidade: string;
    saldo: number;
    custo_medio: number;
    valor_total: number;
    estoque_min: number;
    status: StatusDoInsumo;
    active: boolean;
    lotes: LoteApi[];
}

const categorias = {
    SEED: "Sementes",
    FERTILIZER: "Fertilizantes",
    CROP_PROTECTION: "Defensivos"
};

const valorMoeda = (valor: number) => valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// consultas ao backend
async function consultarApi<T>(url: string, opcoes?: RequestInit): Promise<T> {
    const resposta = await fetch(url, opcoes);
    const dados = await resposta.json().catch(() => null);

    if (!resposta.ok) {
        if (resposta.status === 401) throw new Error("Sua sessão expirou. Entre novamente.");
        if (resposta.status === 403) throw new Error("Você não tem permissão para realizar esta operação.");
        throw new Error(resposta.status < 500 && dados?.error ? dados.error : "Não foi possível concluir a operação. Tente novamente.");
    }

    if (dados === null) throw new Error("Não foi possível carregar os dados. Tente novamente.");
    return dados as T;
}

async function listarInsumos(): Promise<Insumo[]> {
    const insumos = await consultarApi<InsumoApi[]>("/api/supplies?inativos=true");

    return Promise.all(insumos.map(async insumo => {
        const lotes = await consultarApi<LoteApi[]>(`/api/supplies/${insumo.id}/lots`);
        return {
            id: insumo.id,
            nome_do_insumo: insumo.name,
            categoria: categorias[insumo.category],
            unidade: insumo.unit,
            saldo: insumo.balance,
            custo_medio: insumo.average_cost,
            valor_total: insumo.total_value,
            estoque_min: insumo.min_stock,
            active: insumo.active,
            status: !insumo.active ? "Inativo" : insumo.status === "REPLENISH" ? "Reposição Necessária" : "Normal",
            lotes
        };
    }));
}

export default function EstoqueDeInsumos() {
    const [busca, setBusca] = useState("");
    const [categoria, setCategoria] = useState("Todos");
    const [status, setStatus] = useState("Todos os status");
    const [lista_insumos, setInsumo] = useState<Insumo[]>([]);
    const [carregando, setCarregando] = useState(true);
    const [salvando, setSalvando] = useState(false);
    const [erro, setErro] = useState("");
    const [mensagem, setMensagem] = useState("");

    const [modal_aberto, setAberto] = useState(false);
    const [editando, setEdit] = useState<string | null>(null);
    const [detalhes, setDetalhes] = useState<string | null>(null);
    const [entrada, setEntrada] = useState<string | null>(null);
    const [form_modal, setFormulario] = useState({
        nome_do_insumo: "", categoria: "", unidade: "", estoque_min: "", active: true
    });
    const [form_entrada, setFormEntrada] = useState({
        quantidade: "", custo_unitario: "", lote: "", validade: "", data: ""
    });

    const [alertas, setAlertas] = useState<AlertasApi | null>(null);
    const [perda_modal, setPerdaAberto] = useState(false);
    const [form_ajuste, setFormAjuste] = useState({
        idInsumo: "", lote: "", tipo_ajuste: "INCREASE", quantidade: "", justificativa: "", data: ""
    });
    const [form_perda, setFormPerda] = useState({
        idInsumo: "", lote: "", quantidade: "", justificativa: "", data: ""
    });
    const [historico, setHistorico] = useState<HistoricoApi | null>(null);
    const [pagina, setPagina] = useState(1);
    const [erroHistorico, setErroHistorico] = useState("");
    const [erroAjuste, setErroAjuste] = useState("");
    const [erroPerda, setErroPerda] = useState("");

    useEffect(() => {
        let cancelado = false;
        consultarApi<AlertasApi>("/api/supplies/alerts")
            .then(dados => { if (!cancelado) setAlertas(dados); })
            .catch(() => { if (!cancelado) setAlertas(null); });
        listarInsumos()
            .then(insumos => { if (!cancelado) setInsumo(insumos); })
            .catch(error => { if (!cancelado) setErro(error.message); })
            .finally(() => { if (!cancelado) setCarregando(false); });
        return () => { cancelado = true; };
    }, []);

    useEffect(() => {
        let cancelado = false;
        if (!detalhes) return;
        consultarApi<HistoricoApi>(`/api/supplies/${detalhes}/movements?pagina=${pagina}`)
            .then(dados => { if (!cancelado) setHistorico(dados); })
            .catch(error => { if (!cancelado) setErroHistorico(error.message); });
        return () => { cancelado = true; };
    }, [detalhes, pagina]);

    async function atualizarLista() {
        setCarregando(true);
        try {
            const [insumos, dadosAlertas] = await Promise.all([listarInsumos(), consultarApi<AlertasApi>("/api/supplies/alerts").catch(() => null)]);
            setInsumo(insumos);
            setAlertas(dadosAlertas);
        } catch (error) {
            setErro(error instanceof Error ? error.message : "Erro ao atualizar estoque.");
        } finally {
            setCarregando(false);
        }
    }

    const ativos = lista_insumos.filter(insumo => insumo.active);
    const reposicao = alertas ? alertas.replenish.map(insumo => ({
        id: insumo.id, nome_do_insumo: insumo.name, saldo: insumo.balance,
        estoque_min: insumo.min_stock, unidade: insumo.unit
    })) : ativos.filter(insumo => insumo.status === "Reposição Necessária");
    const lotesComAlerta = lista_insumos.flatMap(insumo => insumo.lotes.filter(lote => lote.expiry_date !== null).map(lote => ({
        supply_id: insumo.id, supply_name: insumo.nome_do_insumo, unit: insumo.unidade,
        lot_id: lote.id, lot_number: lote.lot_number, expiry_date: lote.expiry_date!, balance: lote.balance, status: lote.status
    })));
    const vencidos = alertas?.expired_lots ?? lotesComAlerta.filter(lote => lote.status === "EXPIRED");
    const aVencer = alertas?.expiring_lots ?? lotesComAlerta.filter(lote => lote.status === "EXPIRING");
    const insumoAjuste = ativos.find(insumo => insumo.id === form_ajuste.idInsumo);
    const insumoPerda = lista_insumos.find(insumo => insumo.id === form_perda.idInsumo);
    const valor_total = ativos.reduce((total, insumo) => total + insumo.valor_total, 0);
    const filtrados = lista_insumos.filter(insumo =>
        (insumo.nome_do_insumo.toLowerCase().includes(busca.toLowerCase()) ||
            insumo.lotes.some(lote => lote.lot_number?.toLowerCase().includes(busca.toLowerCase()))) &&
        (categoria === "Todos" || insumo.categoria === categoria) &&
        (status === "Todos os status" || insumo.status === status ||
            (status === "Bloqueado" && insumo.lotes.some(lote => lote.status === "EXPIRED")))
    );

    function limparFormulario() {
        setFormulario({ nome_do_insumo: "", categoria: "", unidade: "", estoque_min: "", active: true });
        setAberto(false);
        setEdit(null);
    }

    // cadastra ou edita de acordo com o id selecionado
    async function cadastrarInsumo(x: React.FormEvent<HTMLFormElement>) {
        x.preventDefault();
        if (salvando) return;
        const categoriaApi = Object.entries(categorias).find(([, nome]) => nome === form_modal.categoria)?.[0];
        if (!form_modal.nome_do_insumo.trim() || !categoriaApi || !form_modal.unidade ||
            form_modal.estoque_min === "" || Number(form_modal.estoque_min) < 0) {
            setErro("Preencha todos os campos corretamente.");
            return;
        }
        setSalvando(true);
        setErro("");
        setMensagem("");
        try {
            await consultarApi<InsumoApi>(editando ? `/api/supplies/${editando}` : "/api/supplies", {
                method: editando ? "PATCH" : "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: form_modal.nome_do_insumo.trim(),
                    category: categoriaApi,
                    unit: form_modal.unidade,
                    min_stock: Number(form_modal.estoque_min),
                    ...(editando ? { active: form_modal.active } : {})
                })
            });
            setMensagem(editando ? "Insumo atualizado." : "Insumo cadastrado.");
            limparFormulario();
            await atualizarLista();
        } catch (error) {
            setErro(error instanceof Error ? error.message : "Erro ao salvar insumo.");
        } finally {
            setSalvando(false);
        }
    }

    function abrirEntrada(id: string) {
        setEntrada(id);
        setFormEntrada({ quantidade: "", custo_unitario: "", lote: "", validade: "", data: "" });
        setErro("");
    }

    async function registrarEntrada(x: React.FormEvent<HTMLFormElement>) {
        x.preventDefault();
        if (!entrada || salvando) return;
        const quantidade = Number(form_entrada.quantidade);
        const custo = Number(form_entrada.custo_unitario);
        if (!Number.isFinite(quantidade) || quantidade <= 0 || form_entrada.custo_unitario === "" || !Number.isFinite(custo) || custo < 0) {
            setErro("Informe uma quantidade positiva e um custo válido.");
            return;
        }
        setSalvando(true);
        setErro("");
        setMensagem("");
        try {
            await consultarApi<InsumoApi>(`/api/supplies/${entrada}/entries`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    quantity: quantidade,
                    unit_cost: custo,
                    lot_number: form_entrada.lote.trim() || undefined,
                    expiry_date: form_entrada.validade || undefined,
                    movement_date: form_entrada.data || undefined
                })
            });
            setEntrada(null);
            setMensagem("Entrada registrada com sucesso.");
            await atualizarLista();
        } catch (error) {
            setErro(error instanceof Error ? error.message : "Erro ao registrar entrada.");
        } finally {
            setSalvando(false);
        }
    }

    // ajusta o saldo de um lote existente
    async function ajustarInventario(x: React.FormEvent<HTMLFormElement>) {
        x.preventDefault();
        if (salvando) return;
        const lote = insumoAjuste?.lotes.find(lote => lote.id === form_ajuste.lote);
        const quantidade = Number(form_ajuste.quantidade);
        if (!lote || !Number.isFinite(quantidade) || quantidade <= 0 || !form_ajuste.justificativa.trim()) {
            setErroAjuste("Preencha todos os campos corretamente.");
            return;
        }
        if (form_ajuste.tipo_ajuste === "DECREASE" && quantidade > lote.balance) {
            setErroAjuste("Saldo insuficiente no lote selecionado.");
            return;
        }

        setSalvando(true);
        setErro("");
        setErroAjuste("");
        setMensagem("");
        try {
            await consultarApi<InsumoApi>(`/api/supplies/${form_ajuste.idInsumo}/adjustments`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    lot_id: form_ajuste.lote,
                    direction: form_ajuste.tipo_ajuste,
                    quantity: quantidade,
                    reason: form_ajuste.justificativa.trim(),
                    movement_date: form_ajuste.data || undefined
                })
            });
            setFormAjuste({ idInsumo: "", lote: "", tipo_ajuste: "INCREASE", quantidade: "", justificativa: "", data: "" });
            setMensagem("Ajuste de inventário registrado com sucesso.");
            await atualizarLista();
        } catch (error) {
            setErroAjuste(error instanceof Error ? error.message : "Erro ao ajustar inventário.");
        } finally {
            setSalvando(false);
        }
    }

    function abrirPerda() {
        setFormPerda({ idInsumo: "", lote: "", quantidade: "", justificativa: "", data: "" });
        setErroPerda("");
        setPerdaAberto(true);
    }

    async function registrarPerda(x: React.FormEvent<HTMLFormElement>) {
        x.preventDefault();
        if (salvando) return;
        const lote = insumoPerda?.lotes.find(lote => lote.id === form_perda.lote);
        const quantidade = Number(form_perda.quantidade);
        if (!lote || !Number.isFinite(quantidade) || quantidade <= 0 || !form_perda.justificativa.trim()) {
            setErroPerda("Preencha todos os campos corretamente.");
            return;
        }
        if (quantidade > lote.balance) {
            setErroPerda("Saldo insuficiente no lote selecionado.");
            return;
        }

        setSalvando(true);
        setErro("");
        setErroPerda("");
        setMensagem("");
        try {
            await consultarApi<InsumoApi>(`/api/supplies/${form_perda.idInsumo}/losses`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    lot_id: form_perda.lote,
                    quantity: quantidade,
                    reason: form_perda.justificativa.trim(),
                    movement_date: form_perda.data || undefined
                })
            });
            setPerdaAberto(false);
            setMensagem("Perda ou descarte registrado com sucesso.");
            await atualizarLista();
        } catch (error) {
            setErroPerda(error instanceof Error ? error.message : "Erro ao registrar perda.");
        } finally {
            setSalvando(false);
        }
    }

    function abrirDetalhes(id: string) {
        setHistorico(null);
        setErroHistorico("");
        setPagina(1);
        setDetalhes(id);
    }

    function mudarPagina(novaPagina: number) {
        setHistorico(null);
        setErroHistorico("");
        setPagina(novaPagina);
    }

    function exportarCatalogo() {
        const linhas = [["Insumo", "Categoria", "Saldo", "Unidade", "Custo médio", "Valor total", "Status"],
        ...filtrados.map(insumo => [insumo.nome_do_insumo, insumo.categoria, insumo.saldo, insumo.unidade, insumo.custo_medio, insumo.valor_total, insumo.status])];
        const csv = linhas.map(linha => linha.map(valor => {
            const texto = String(valor);
            const seguro = typeof valor === "string" && /^[=+@\-\t\r]/.test(texto) ? "'" + texto : texto;
            return '"' + seguro.replaceAll('"', '""') + '"';
        }).join(";")).join("\r\n");
        const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" }));
        const link = document.createElement("a");
        link.href = url;
        link.download = "estoque.csv";
        link.click();
        URL.revokeObjectURL(url);
    }

    const insumoDetalhes = lista_insumos.find(insumo => insumo.id === detalhes);
    const insumoEntrada = lista_insumos.find(insumo => insumo.id === entrada);
    return (
        <main className="min-h-screen min-w-0 bg-[#f8f7f6] px-4 py-6 text-[#202820] sm:px-6 lg:px-8">
            <div className="mx-auto flex max-w-[1440px] flex-col gap-6">
                {/*Cabeçalho */}
                <header className="flex flex-col gap-4 border-b border-[#bdc7b9] pb-4 xl:flex-row xl:items-center xl:justify-between">
                    <div className="min-w-0">
                        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-[#667362]">Operações agrícolas / Módulo de suprimentos RD-002</p>
                        <h1 className="text-2xl font-bold tracking-tight text-primary sm:text-3xl">Estoque de Insumos e Almoxarifado</h1>
                        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[#536052]">Gerenciamento físico, rastreabilidade de defensivos, sementes e conciliação ponderada unitária (UC04 / RF-058 a RF-071).</p>
                    </div>
                    <div className="flex flex-wrap gap-2.5">
                        <button type="button" onClick={() => document.getElementById("ajuste-inventario")?.scrollIntoView({ behavior: "smooth" })} className="inline-flex items-center gap-2 rounded-lg border border-[#bdc7b9] bg-white px-3 py-2.5 text-sm font-medium shadow-sm hover:bg-gray-100"><FiSliders /> Ajuste de Inventário</button>
                        <button type="button" onClick={abrirPerda} className="inline-flex items-center gap-2 rounded-lg border border-orange-700 bg-white px-3 py-2.5 text-sm font-medium text-orange-800 hover:bg-orange-50"><FiTrash2 /> Registrar Perda/Descarte</button>
                        <button type="button" onClick={() => { limparFormulario(); setErro(""); setAberto(true); }} className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-darker-primary"><FiPlus /> Novo Insumo</button>
                        {modal_aberto && (
                            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
                                <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
                                    <h2 className="text-xl font-semibold text-green-900 mb-6">{editando ? "Editar Insumo" : "Cadastrar Insumo"}</h2>


                                    <form onSubmit={cadastrarInsumo} className="flex flex-col gap-4">

                                        <div className="flex flex-col gap-1">
                                            <label htmlFor="nome_do_insumo" className="text-sm font-medium text-gray-700" >Nome do Insumo</label>
                                            <input type="text" required id="nome_do_insumo" className="flex flex-col gap-1 w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-100" value={form_modal.nome_do_insumo} onChange={x => setFormulario({ ...form_modal, nome_do_insumo: x.target.value })}></input>
                                        </div>



                                        <div className="flex flex-col gap-1">
                                            <label htmlFor="categoria" className="text-sm font-medium text-gray-700" >Selecione a Categoria</label>
                                            <select id="categoria" required className="flex flex-col gap-1 w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-100" value={form_modal.categoria} onChange={x => setFormulario({ ...form_modal, categoria: x.target.value })}>
                                                <option value="" disabled>Selecione uma categoria</option>
                                                <option>Defensivos</option>
                                                <option>Fertilizantes</option>
                                                <option>Sementes</option>
                                            </select>
                                        </div>


                                        <div className="flex flex-col gap-1">
                                            <label htmlFor="unidade" className="text-sm font-medium text-gray-700" >Selecione a Unidade</label>
                                            <select id="unidade" required className="flex flex-col gap-1 w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-100" value={form_modal.unidade} onChange={x => setFormulario({ ...form_modal, unidade: x.target.value })} >
                                                <option value="" disabled>Selecione uma unidade</option>
                                                <option>kg</option>
                                                <option>L</option>
                                                <option>un</option>
                                            </select>
                                        </div>


                                        <div className="flex flex-col gap-1">
                                            <label htmlFor="estoque_min" className="text-sm font-medium text-gray-700" >Estoque Minimo: </label>
                                            <input type="number" min={0} required step="any" id="estoque_min" className="flex flex-col gap-1 w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-100 " value={form_modal.estoque_min} onChange={x => setFormulario({ ...form_modal, estoque_min: x.target.value })}></input>
                                        </div>




                                        {editando && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form_modal.active} onChange={x => setFormulario({ ...form_modal, active: x.target.checked })} /> Insumo ativo</label>}
                                        {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}
                                        <div className="flex justify-end gap-3 border-t border-gray-200 pt-4 mt-2">

                                            <button type="button" disabled={salvando} onClick={() => limparFormulario()} className=" bg-red-800 text-white rounded-lg border border-gray-300 px-5 py-2 text-gray-700 hover:bg-gray-100 cursor-pointer">Cancelar</button>
                                            <button type="submit" disabled={salvando} className="rounded-lg bg-green-800 px-5 py-2 font-medium text-white hover:bg-green-900 cursor-pointer">{salvando ? "Salvando..." : "Salvar"}</button>
                                        </div>

                                    </form>



                                </div>
                            </div>
                        )}

                    </div>
                </header>

                {carregando && <p role="status">Carregando estoque...</p>}
                {erro && !modal_aberto && !entrada && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-800">{erro} <button type="button" className="underline" onClick={() => { setErro(""); void atualizarLista(); }}>Tentar novamente</button></p>}
                {mensagem && <p role="status" className="rounded-lg bg-green-50 p-3 text-green-800">{mensagem}</p>}
                {/*Alertas de estoque*/}
                <section aria-label="Alertas de estoque" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    {reposicao.length > 0 && <article className="flex gap-3 rounded-r-lg border border-amber-200 border-l-4 border-l-amber-500 bg-amber-50 p-4 shadow-sm">
                        <FiAlertTriangle className="mt-1 shrink-0 text-xl text-orange-700" aria-hidden="true" />
                        <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                                <h2 className="font-semibold text-orange-800">Alerta de Reposição Crítica (RF-067)</h2>
                                <span className="rounded-full bg-amber-200 px-2.5 py-1 text-xs font-medium text-orange-900">Estoque mínimo atingido</span>
                            </div>
                            <p className="mt-2 text-sm leading-relaxed text-amber-950">{reposicao.map(insumo => <span key={insumo.id} className="block">{insumo.nome_do_insumo}: saldo <strong>{insumo.saldo} {insumo.unidade}</strong> (mínimo: {insumo.estoque_min} {insumo.unidade}).</span>)}</p>
                            <p className="mt-3 text-xs text-amber-800">Almoxarifado central • Reposição necessária</p>
                        </div>
                    </article>}
                    {vencidos.length > 0 && <article className="flex gap-3 rounded-r-lg border border-red-200 border-l-4 border-l-red-600 bg-red-50 p-4 shadow-sm">
                        <FiLock className="mt-1 shrink-0 text-xl text-red-700" aria-hidden="true" />
                        <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                                <h2 className="font-semibold text-red-800">Bloqueio e validade (RF-068)</h2>
                                <span className="rounded-full bg-red-700 px-2.5 py-1 text-xs font-semibold text-white">Lote bloqueado</span>
                            </div>
                            <p className="mt-2 text-sm leading-relaxed text-red-900">{vencidos.map(lote => <span key={lote.lot_id} className="block">{lote.supply_name}: lote {lote.lot_number || "sem número"} vencido em {lote.expiry_date.split("-").reverse().join("/")}.</span>)}</p>
                            <p className="mt-3 text-xs text-red-800">Consulte os detalhes do lote para verificar o registro.</p>
                        </div>
                    </article>}
                    {aVencer.length > 0 && <article className="flex gap-3 rounded-r-lg border border-amber-200 border-l-4 border-l-amber-500 bg-amber-50 p-4 shadow-sm">
                        <FiAlertTriangle className="mt-1 shrink-0 text-xl text-orange-700" />
                        <div>
                            <h2 className="font-semibold text-orange-800">Lotes próximos do vencimento</h2>
                            <p className="mt-2 text-sm text-amber-950">{aVencer.map(lote => <span key={lote.lot_id} className="block">{lote.supply_name}: lote {lote.lot_number || "sem número"} — validade {lote.expiry_date.split("-").reverse().join("/")}</span>)}</p>
                        </div>
                    </article>}
                </section>

                {/*Indicadores — tarefa futura: extrair um componente com props */}
                <section aria-label="Indicadores" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <article className="rounded-lg border border-[#bdc7b9] border-t-4 border-t-primary bg-white p-4 shadow-sm">
                        <div className="flex items-start justify-between gap-2 text-sm"><span>Valor Total em Estoque</span><FiDollarSign className="shrink-0 text-lg text-primary" /></div>
                        <p className="mt-2 text-2xl font-bold">{carregando ? "—" : valorMoeda(valor_total)}</p>
                        <p className="mt-1 text-xs text-[#667362]">Valor dos insumos ativos</p>
                    </article>
                    <article className="rounded-lg border border-[#bdc7b9] border-t-4 border-t-primary bg-white p-4 shadow-sm">
                        <div className="flex items-start justify-between gap-2 text-sm"><span>Itens Monitorados Ativos</span><FiLayers className="shrink-0 text-lg text-primary" /></div>
                        <p className="mt-2 text-2xl font-bold">{carregando ? "—" : ativos.length} itens</p>
                        <p className="mt-1 text-xs text-[#667362]">Insumos no catálogo</p>
                    </article>
                    <article className="rounded-lg border border-[#bdc7b9] border-t-4 border-t-amber-500 bg-white p-4 shadow-sm">
                        <div className="flex items-start justify-between gap-2 text-sm"><span>Déficit de Reposição</span><FiAlertTriangle className="shrink-0 text-lg text-orange-700" /></div>
                        <p className="mt-2 text-2xl font-bold text-orange-700">{carregando ? "—" : reposicao.length} insumo(s)</p>
                        <p className="mt-1 text-xs text-[#667362]">No limite ou abaixo do estoque mínimo</p>
                    </article>
                    <article className="rounded-lg border border-[#bdc7b9] border-t-4 border-t-red-600 bg-white p-4 shadow-sm">
                        <div className="flex items-start justify-between gap-2 text-sm"><span>Lotes bloqueados</span><FiLock className="shrink-0 text-lg text-red-700" /></div>
                        <p className="mt-2 text-2xl font-bold text-red-700">{carregando ? "—" : vencidos.length} lote(s)</p>
                        <p className="mt-1 text-xs text-red-700">Bloqueio por validade</p>
                    </article>
                </section>

                {/*filtros e tabela */}
                <section className="overflow-hidden rounded-lg border border-[#bdc7b9] bg-white shadow-sm">
                    <div className="flex flex-col gap-3 border-b border-[#bdc7b9] bg-[#f8f7f6] p-4">
                        <div className="flex flex-wrap items-center gap-2 text-sm">
                            <span className="mr-1 font-medium">Filtrar por categoria:</span>
                            <button type="button" onClick={() => setCategoria("Todos")} className={`rounded-full border border-[#bdc7b9] ${categoria === "Todos" ? "bg-primary font-semibold text-white" : "bg-white text-black font-medium"}  px-3 py-1.5 text-xs`}>Todos ({(lista_insumos.length)})</button>
                            <button type="button" onClick={() => setCategoria("Defensivos")} className={`rounded-full border border-[#bdc7b9] ${categoria === "Defensivos" ? "bg-primary font-semibold text-white" : "bg-white text-black font-medium"}  px-3 py-1.5 text-xs`}>Defensivos</button>
                            <button type="button" onClick={() => setCategoria("Fertilizantes")} className={`rounded-full border border-[#bdc7b9] ${categoria === "Fertilizantes" ? "bg-primary font-semibold text-white" : "bg-white text-black font-medium"}  px-3 py-1.5 text-xs`}>Fertilizantes</button>
                            <button type="button" onClick={() => setCategoria("Sementes")} className={`rounded-full border border-[#bdc7b9] ${categoria === "Sementes" ? "bg-primary font-semibold text-white" : "bg-white text-black font-medium"}  px-3 py-1.5 text-xs`}>Sementes</button>
                        </div>
                        <div className="flex flex-wrap items-center gap-3">

                            <input aria-label="Buscar insumo" placeholder="Buscar por nome ou lote..." className="min-w-0 flex-1 rounded-lg border border-[#bdc7b9] bg-white px-3 py-2 text-sm outline-none focus:border-primary sm:max-w-xs" value={busca} onChange={x => setBusca(x.target.value)} />

                            <label htmlFor="status" className="text-sm">Status:</label>
                            <select id="status" value={status} onChange={x => setStatus(x.target.value)} className="rounded-lg border border-[#bdc7b9] bg-white px-3 py-2 text-sm">
                                <option>Todos os status</option><option>Normal</option><option>Reposição Necessária</option><option>Bloqueado</option><option>Inativo</option>
                            </select>
                            <button type="button" onClick={exportarCatalogo} aria-label="Exportar catálogo" className="rounded-lg border border-[#bdc7b9] bg-white p-2"><FiDownload /></button>
                        </div>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[850px] border-collapse text-left text-sm">
                            <thead className="border-b border-[#bdc7b9] bg-[#f2f1ef] text-xs font-semibold text-[#60645e]">
                                <tr>
                                    <th scope="col" className="px-4 py-4">Descrição do Insumo</th>
                                    <th scope="col" className="px-3 py-4">Categoria</th>
                                    <th scope="col" className="px-3 py-4 text-right">Saldo Atual</th>
                                    <th scope="col" className="px-3 py-4">Unid.</th>
                                    <th scope="col" className="px-3 py-4 text-right">Custo Médio (R$)</th>
                                    <th scope="col" className="px-3 py-4 text-right">Valor Total em Estoque</th>
                                    <th scope="col" className="px-3 py-4 text-center">Status</th>
                                    <th scope="col" className="px-3 py-4 text-center">Ações</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#bdc7b9]">
                                {!carregando && !erro && filtrados.length === 0 && <tr><td colSpan={8} className="p-6 text-center">Nenhum insumo encontrado.</td></tr>}
                                {filtrados.map(insumo => (
                                    <tr key={insumo.id} className="hover:bg-gray-50">
                                        <td className="px-4 py-3">
                                            <p className="font-semibold">{insumo.nome_do_insumo}</p>
                                            <p className="text-xs text-gray-500">{insumo.lotes.map(lote => lote.lot_number || "Sem número").join(", ") || "Sem lotes"}</p>
                                        </td>
                                        <td className="px-4 py-3 text-left">{insumo.categoria}</td>
                                        <td className="px-4 py-3 text-right">{insumo.saldo}</td>
                                        <td className="px-4 py-3">{insumo.unidade}</td>
                                        <td className="px-4 py-3 text-right">{valorMoeda(insumo.custo_medio)}</td>
                                        <td className="px-4 py-3 font-semibold text-right">{valorMoeda(insumo.valor_total)}</td>
                                        <td className="px-4 py-3 text-center">{insumo.status}{insumo.lotes.some(lote => lote.status === "EXPIRED") && <span className="block text-xs text-red-700">Lote bloqueado</span>}</td>
                                        <td className="px-4 py-3 text-center">
                                            <div className="flex justify-center gap-3">
                                                <button type="button" title="Consultar lotes e movimentações" onClick={() => abrirDetalhes(insumo.id)}>
                                                    <FiEye />
                                                </button>

                                                <button type="button" onClick={() => {
                                                    setFormulario({
                                                        nome_do_insumo: insumo.nome_do_insumo,
                                                        categoria: insumo.categoria,
                                                        unidade: insumo.unidade,
                                                        estoque_min: String(insumo.estoque_min),
                                                        active: insumo.active
                                                    });

                                                    setErro("");
                                                    setEdit(insumo.id);
                                                    setAberto(true);
                                                }}>
                                                    <FiEdit2 />
                                                </button>
                                                <button type="button" title="Registrar entrada" disabled={!insumo.active} onClick={() => abrirEntrada(insumo.id)} className="disabled:opacity-40"><FiPlus /></button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[#bdc7b9] p-4 text-xs text-[#667362]">
                        <p>Exibindo <strong>{filtrados.length} de {lista_insumos.length}</strong> insumos cadastrados</p>
                        <div className="flex gap-2"><button type="button" disabled className="rounded border px-3 py-1.5 opacity-50">Anterior</button><span className="rounded bg-primary px-3 py-1.5 font-semibold text-white">1</span><button type="button" disabled className="rounded border px-3 py-1.5 opacity-50">Próximo</button></div>
                    </footer>
                </section>

                {/*Ajuste de inventário*/}
                <section id="ajuste-inventario" className="rounded-lg border border-[#bdc7b9] bg-white p-5 text-sm shadow-sm">
                    <div className="border-b border-[#bdc7b9] pb-4">
                        <h2 className="font-bold text-lg"><FiSliders className="inline text-primary" /> Ajuste e Conciliação Rápida de Inventário Físico</h2>
                        <p className="mt-1 text-xs text-[#667362]">RF-065 / RF-066 — Não é permitido saldo final negativo.</p>
                    </div>
                    <form onSubmit={ajustarInventario} className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
                        <label className="flex flex-col gap-1">Insumo *
                            <select required value={form_ajuste.idInsumo} onChange={x => setFormAjuste({ ...form_ajuste, idInsumo: x.target.value, lote: "" })} className="rounded-lg border p-2">
                                <option value="">Selecione um insumo</option>
                                {ativos.map(insumo => <option key={insumo.id} value={insumo.id}>{insumo.nome_do_insumo}</option>)}
                            </select>
                        </label>
                        <label className="flex flex-col gap-1">Lote *
                            <select required disabled={!insumoAjuste} value={form_ajuste.lote} onChange={x => setFormAjuste({ ...form_ajuste, lote: x.target.value })} className="rounded-lg border p-2">
                                <option value="">Selecione um lote</option>
                                {insumoAjuste?.lotes.map(lote => <option key={lote.id} value={lote.id}>{lote.lot_number || "Sem número"} — {lote.balance} {insumoAjuste.unidade}</option>)}
                            </select>
                        </label>
                        <label className="flex flex-col gap-1">Tipo de ajuste *
                            <select value={form_ajuste.tipo_ajuste} onChange={x => setFormAjuste({ ...form_ajuste, tipo_ajuste: x.target.value })} className="rounded-lg border p-2">
                                <option value="INCREASE">Entrada física</option><option value="DECREASE">Baixa / ajuste</option>
                            </select>
                        </label>
                        <label className="flex flex-col gap-1">Quantidade *
                            <input required type="number" min="0.01" step="any" value={form_ajuste.quantidade} onChange={x => setFormAjuste({ ...form_ajuste, quantidade: x.target.value })} placeholder="0,00" className="rounded-lg border p-2" />
                        </label>
                        <label className="flex flex-col gap-1">Data (opcional)
                            <input type="date" value={form_ajuste.data} onChange={x => setFormAjuste({ ...form_ajuste, data: x.target.value })} className="rounded-lg border p-2" />
                        </label>
                        <label className="flex flex-col gap-1 md:col-span-2 xl:col-span-2">Justificativa *
                            <textarea required rows={2} maxLength={255} value={form_ajuste.justificativa} onChange={x => setFormAjuste({ ...form_ajuste, justificativa: x.target.value })} className="rounded-lg border p-2" />
                        </label>
                        <button type="submit" disabled={salvando || carregando || !form_ajuste.lote} className="self-end rounded-lg bg-primary px-4 py-2 text-white disabled:opacity-50">{salvando ? "Salvando..." : "Confirmar ajuste"}</button>
                        {insumoAjuste && insumoAjuste.lotes.length === 0 && <p className="text-xs text-[#667362] md:col-span-2">Nenhum lote com saldo disponível. Registre uma entrada de estoque.</p>}
                        {erroAjuste && <p role="alert" className="text-red-700 md:col-span-2 xl:col-span-4">{erroAjuste}</p>}
                    </form>
                </section>

                {perda_modal && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                        <div className="max-h-[90vh] w-full max-w-lg overflow-auto rounded-xl bg-white p-6 shadow-xl">
                            <h2 className="mb-4 text-xl font-semibold text-green-900">Registrar Perda ou Descarte</h2>
                            <form onSubmit={registrarPerda} className="flex flex-col gap-3">
                                <label className="flex flex-col gap-1 text-sm">Insumo *
                                    <select required value={form_perda.idInsumo} onChange={x => setFormPerda({ ...form_perda, idInsumo: x.target.value, lote: "" })} className="rounded-lg border p-2">
                                        <option value="">Selecione um insumo</option>
                                        {lista_insumos.map(insumo => <option key={insumo.id} value={insumo.id}>{insumo.nome_do_insumo}</option>)}
                                    </select>
                                </label>
                                <label className="flex flex-col gap-1 text-sm">Lote *
                                    <select required disabled={!insumoPerda} value={form_perda.lote} onChange={x => setFormPerda({ ...form_perda, lote: x.target.value })} className="rounded-lg border p-2">
                                        <option value="">Selecione o lote</option>
                                        {insumoPerda?.lotes.map(lote => <option key={lote.id} value={lote.id}>{lote.lot_number || "Sem número"} — {lote.balance} {insumoPerda.unidade}</option>)}
                                    </select>
                                </label>
                                <label className="flex flex-col gap-1 text-sm">Quantidade *
                                    <input required type="number" min="0.01" step="any" value={form_perda.quantidade} onChange={x => setFormPerda({ ...form_perda, quantidade: x.target.value })} className="rounded-lg border p-2" />
                                </label>
                                <label className="flex flex-col gap-1 text-sm">Data (opcional)
                                    <input type="date" value={form_perda.data} onChange={x => setFormPerda({ ...form_perda, data: x.target.value })} className="rounded-lg border p-2" />
                                </label>
                                <label className="flex flex-col gap-1 text-sm">Justificativa *
                                    <textarea required maxLength={255} rows={3} value={form_perda.justificativa} onChange={x => setFormPerda({ ...form_perda, justificativa: x.target.value })} className="rounded-lg border p-2" />
                                </label>
                                {insumoPerda && insumoPerda.lotes.length === 0 && <p className="text-sm">Nenhum lote com saldo disponível.</p>}
                                {erroPerda && <p role="alert" className="text-sm text-red-700">{erroPerda}</p>}
                                <div className="flex justify-end gap-3">
                                    <button type="button" disabled={salvando} onClick={() => setPerdaAberto(false)} className="rounded-lg border px-4 py-2">Cancelar</button>
                                    <button type="submit" disabled={salvando || !form_perda.lote} className="rounded-lg bg-primary px-4 py-2 text-white disabled:opacity-50">{salvando ? "Salvando..." : "Registrar"}</button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}

                {insumoDetalhes && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                        <div className="max-h-[90vh] w-full max-w-lg overflow-auto rounded-xl bg-white p-6 shadow-xl">
                            <h2 className="mb-4 text-xl font-semibold text-green-900">Lotes — {insumoDetalhes.nome_do_insumo}</h2>
                            {insumoDetalhes.lotes.length === 0 && <p>Nenhum lote com saldo.</p>}
                            {insumoDetalhes.lotes.map(lote => (
                                <div key={lote.id} className="mb-3 rounded-lg border p-3 text-sm">
                                    <p className="font-semibold">{lote.lot_number || "Sem número"}</p>
                                    <p>Saldo: {lote.balance} {insumoDetalhes.unidade}</p>
                                    <p>Validade: {lote.expiry_date?.split("-").reverse().join("/") || "Sem validade"}</p>
                                    <p className={lote.status === "EXPIRED" ? "text-red-700" : lote.status === "EXPIRING" ? "text-orange-700" : "text-green-800"}>{lote.status === "EXPIRED" ? "Vencido / bloqueado" : lote.status === "EXPIRING" ? "Próximo do vencimento" : "Normal"}</p>
                                </div>
                            ))}
                            <h3 className="mb-3 mt-5 border-t pt-4 font-semibold">Histórico de movimentações</h3>
                            {erroHistorico && <p role="alert" className="text-sm text-red-700">{erroHistorico}</p>}
                            {!historico && !erroHistorico && <p className="text-sm">Carregando movimentações...</p>}
                            {historico && historico.items.length === 0 && <p className="text-sm">Nenhuma movimentação registrada.</p>}
                            {historico?.items.map(movimento => (
                                <div key={movimento.id} className="mb-3 rounded-lg border p-3 text-sm">
                                    <p className="font-semibold">{tiposMovimentacao[movimento.type]} — {movimento.movement_date.split("-").reverse().join("/")}</p>
                                    <p>Lote: {movimento.lot_number || "Sem número"}</p>
                                    <p>Quantidade: {movimento.quantity} {insumoDetalhes.unidade}</p>
                                    <p>Saldo após a movimentação: {movimento.resulting_balance} {insumoDetalhes.unidade}</p>
                                    <p>Custo unitário: {valorMoeda(movimento.unit_cost)}</p>
                                    <p>Responsável: {movimento.user_name}</p>
                                    {movimento.reason && <p>Justificativa: {movimento.reason}</p>}
                                </div>
                            ))}
                            {historico && <div className="mb-4 flex items-center justify-between gap-2 text-xs">
                                <button type="button" disabled={pagina <= 1} onClick={() => mudarPagina(pagina - 1)} className="rounded border px-2 py-1 disabled:opacity-40">Anterior</button>
                                <span>Página {pagina} de {Math.max(1, Math.ceil(historico.total / historico.page_size))}</span>
                                <button type="button" disabled={pagina * historico.page_size >= historico.total} onClick={() => mudarPagina(pagina + 1)} className="rounded border px-2 py-1 disabled:opacity-40">Próxima</button>
                            </div>}
                            <button type="button" onClick={() => setDetalhes(null)} className="rounded-lg bg-primary px-4 py-2 text-white">Fechar</button>
                        </div>
                    </div>
                )}

                {insumoEntrada && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                        <div className="max-h-[90vh] w-full max-w-lg overflow-auto rounded-xl bg-white p-6 shadow-xl">
                            <h2 className="mb-4 text-xl font-semibold text-green-900">Entrada — {insumoEntrada.nome_do_insumo}</h2>
                            <form onSubmit={registrarEntrada} className="flex flex-col gap-3">
                                <label className="flex flex-col gap-1 text-sm">Quantidade ({insumoEntrada.unidade})
                                    <input type="number" required min="0.01" step="any" value={form_entrada.quantidade} onChange={x => setFormEntrada({ ...form_entrada, quantidade: x.target.value })} className="rounded-lg border p-2" />
                                </label>
                                <label className="flex flex-col gap-1 text-sm">Custo unitário (R$)
                                    <input type="number" required min="0" step="any" value={form_entrada.custo_unitario} onChange={x => setFormEntrada({ ...form_entrada, custo_unitario: x.target.value })} className="rounded-lg border p-2" />
                                </label>
                                <label className="flex flex-col gap-1 text-sm">Número do lote
                                    <input required={insumoEntrada.categoria === "Defensivos" || form_entrada.validade !== ""} value={form_entrada.lote} onChange={x => setFormEntrada({ ...form_entrada, lote: x.target.value })} className="rounded-lg border p-2" />
                                </label>
                                <label className="flex flex-col gap-1 text-sm">Validade
                                    <input type="date" required={insumoEntrada.categoria === "Defensivos"} value={form_entrada.validade} onChange={x => setFormEntrada({ ...form_entrada, validade: x.target.value })} className="rounded-lg border p-2" />
                                </label>
                                <label className="flex flex-col gap-1 text-sm">Data da entrada (opcional)
                                    <input type="date" value={form_entrada.data} onChange={x => setFormEntrada({ ...form_entrada, data: x.target.value })} className="rounded-lg border p-2" />
                                </label>
                                {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}
                                <div className="flex justify-end gap-3">
                                    <button type="button" disabled={salvando} onClick={() => { setEntrada(null); setErro(""); }} className="rounded-lg border px-4 py-2">Cancelar</button>
                                    <button type="submit" disabled={salvando} className="rounded-lg bg-primary px-4 py-2 text-white">{salvando ? "Salvando..." : "Registrar"}</button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}
            </div>
        </main>
    );
}
