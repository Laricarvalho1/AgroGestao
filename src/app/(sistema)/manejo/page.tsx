"use client";
import { useState, useEffect } from "react";
import { FiAlertTriangle, FiCalendar, FiCheckCircle, FiClipboard, FiFileText, FiInfo, FiLock, FiPackage, FiXCircle } from "react-icons/fi";

interface Safra {
    id: string,
    nome: string,
    status: string,
    talhaoId: string
}

interface Talhao {
    id: string,
    nome: string,
    area: number
}

interface Insumo {
    id: string,
    nome: string,
    saldo: number,
    unidade: string
}

interface Lote {
    id: string,
    insumoId: string,
    numero: string,
    validade: string | null,
    status: "NORMAL" | "EXPIRING" | "EXPIRED",
    saldo: number
}

interface Equipamento {
    id: string,
    nome: string,
    horimetro: number,
    status: string
}



interface Manejado {
    safra: string,
    talhao: string,
    atividade: string,
    insumo: string,
    lote: string,
    quantidade: string,
    data: string,
    equipamento: string,
    horimetro: string,
    observacoes: string
}


// formatos recebidos da API
interface InsumoApi {
    id: string,
    name: string,
    balance: number,
    unit: string
}

interface LoteApi {
    id: string,
    lot_number: string | null,
    expiry_date: string | null,
    balance: number,
    status: "NORMAL" | "EXPIRING" | "EXPIRED"
}

interface EquipamentoApi {
    id: string,
    identification: string,
    current_hour_meter: number | string,
    status: string
}

// dados de safras e talhões
interface SafraApi {
    id: string,
    plot_id: string,
    name?: string,
    start_date?: string,
    status: string
}

interface TalhaoApi {
    id: string,
    name: string,
    area_hectares: number | string
}

interface ManejoApi {
    id: string,
    total_cost: number
}

async function consultarApi<T>(url: string, opcoes?: RequestInit): Promise<T> {
    const resposta = await fetch(url, opcoes);
    const dados = await resposta.json().catch(() => null);

    if (!resposta.ok) {
        if (resposta.status === 401) throw new Error("Sua sessão expirou. Entre novamente.");
        if (resposta.status === 403) throw new Error("Você não tem permissão para realizar esta operação.");
        throw new Error(resposta.status < 500 && (dados?.error || dados?.erro) ? dados.error || dados.erro : "Não foi possível concluir a operação. Tente novamente.");
    }

    if (dados === null) throw new Error("Não foi possível carregar os dados. Tente novamente.");
    return dados as T;
}

async function listarSafrasETalhoes() {
    const [safrasApi, talhoesApi] = await Promise.all([
        consultarApi<SafraApi[]>("/api/harvests"),
        consultarApi<TalhaoApi[]>("/api/plots")
    ]);

    if (!Array.isArray(safrasApi) || !Array.isArray(talhoesApi) ||
        safrasApi.some(safra => !safra.id || !safra.plot_id || !safra.status) ||
        talhoesApi.some(talhao => !talhao.id || !talhao.name || !Number.isFinite(Number(talhao.area_hectares)))) {
        throw new Error("Não foi possível carregar safras e talhões.");
    }

    const safras: Safra[] = safrasApi.map(safra => ({
        id: safra.id,
        nome: safra.name || `Safra ${safra.start_date?.slice(0, 10) || safra.id}`,
        status: safra.status,
        talhaoId: safra.plot_id
    }));

    const talhoes: Talhao[] = talhoesApi.map(talhao => ({
        id: talhao.id,
        nome: talhao.name,
        area: Number(talhao.area_hectares)
    }));

    return { safras, talhoes };
}

async function listarInsumos() {
    const dados = await consultarApi<InsumoApi[]>("/api/supplies");
    return dados.map(insumo => ({
        id: insumo.id, nome: insumo.name, saldo: insumo.balance, unidade: insumo.unit
    }));
}

async function listarLotes(id: string): Promise<Lote[]> {
    const dados = await consultarApi<LoteApi[]>(`/api/supplies/${id}/lots`);
    return dados.map(lote => ({
        id: lote.id, insumoId: id, numero: lote.lot_number || "Sem número",
        validade: lote.expiry_date, saldo: lote.balance, status: lote.status
    }));
}

async function listarEquipamentos(): Promise<Equipamento[]> {
    const dados = await consultarApi<EquipamentoApi[]>("/api/equipments");
    return dados.map(equipamento => ({
        id: equipamento.id, nome: equipamento.identification,
        horimetro: Number(equipamento.current_hour_meter), status: equipamento.status
    }));
}

// personalizar os cards do painel Validação do Manejo
type StatusValidacao = "pendente" | "valido" | "invalido";

interface ValidacaoProps {
    titulo: string;
    mensagem: string;
    status: StatusValidacao;
}

function CardValidacao({ titulo, mensagem, status }: ValidacaoProps) {

    const estilos = {
        pendente: "bg-[#f3f2f0] border-transparent text-[#667362]",
        valido: "bg-green-50 border-green-200 text-green-800",
        invalido: "bg-red-50 border-red-200 text-red-900"
    };

    const Icone = status === "valido"
        ? FiCheckCircle
        : status === "invalido"
            ? FiXCircle
            : FiInfo;

    return (
        <li className={`flex gap-2 rounded-lg border p-3 ${estilos[status]}`}>
            <Icone className="mt-1 shrink-0" />

            <div>
                <p className="font-semibold">{titulo}</p>
                <p className="mt-1 text-xs">{mensagem}</p>
            </div>
        </li>
    );
}


export default function Manejo() {
    const campo = "w-full min-w-0 rounded-lg border border-[#c0c8bc] bg-[#f8f7f6] px-3 py-3 text-base font-normal text-[#222722] outline-none focus:border-primary focus:ring-2 focus:ring-green-100 md:text-sm";

    const [manejo, setManejo] = useState<Manejado>({
        safra: "",
        talhao: "",
        atividade: "",
        insumo: "",
        lote: "",
        quantidade: "",
        data: "",
        equipamento: "",
        horimetro: "",
        observacoes: ""
    });

    const [safras, setSafras] = useState<Safra[]>([]);
    const [talhoes, setTalhoes] = useState<Talhao[]>([]);
    const [insumos, setInsumos] = useState<Insumo[]>([]);
    const [lotes, setLotes] = useState<Lote[]>([]);
    const [equipamentos, setEquipamentos] = useState<Equipamento[]>([]);
    const [carregando, setCarregando] = useState(true);
    const [carregandoLotes, setCarregandoLotes] = useState(false);
    const [salvando, setSalvando] = useState(false);
    const [erroSafras, setErroSafras] = useState("");
    const [erro, setErro] = useState("");
    const [erroLotes, setErroLotes] = useState("");
    const [mensagem, setMensagem] = useState("");

    useEffect(() => {
        let cancelado = false;
        listarSafrasETalhoes().then(dados => {
            if (!cancelado) {
                setSafras(dados.safras);
                setTalhoes(dados.talhoes);
            }
        }).catch(error => {
            if (!cancelado) setErroSafras(error.message);
        });

        Promise.all([listarInsumos(), listarEquipamentos()]).then(([insumos, equipamentos]) => {
            if (!cancelado) {
                setInsumos(insumos);
                setEquipamentos(equipamentos);
            }
        }).catch(error => {
            if (!cancelado) setErro(error.message);
        }).finally(() => {
            if (!cancelado) setCarregando(false);
        });
        return () => { cancelado = true; };
    }, []);

    useEffect(() => {
        let cancelado = false;
        if (manejo.insumo === "") return;
        listarLotes(manejo.insumo).then(lotes => {
            if (!cancelado) setLotes(lotes);
        }).catch(error => {
            if (!cancelado) setErroLotes(error.message);
        }).finally(() => {
            if (!cancelado) setCarregandoLotes(false);
        });
        return () => { cancelado = true; };
    }, [manejo.insumo]);

    const safraSelecionada = safras.find(safra => safra.id === manejo.safra);
    const talhoesFiltrados = talhoes.filter(talhao => talhao.id === safraSelecionada?.talhaoId);
    const lotesFiltrados = lotes.filter(lote => lote.insumoId === manejo.insumo);
    const talhaoSeleciona = talhoesFiltrados.find(talhao => talhao.id === manejo.talhao);
    const insumoSelecionado = insumos.find(insumo => insumo.id === manejo.insumo);
    const loteSelecionado = lotesFiltrados.find(lote => lote.id === manejo.lote);
    const equipamentoSelecionado = equipamentos.find(equipamento => equipamento.id === manejo.equipamento);

    //validacoes
    const safraEncerrada = safraSelecionada !== undefined && !["Em Andamento", "IN_PROGRESS"].includes(safraSelecionada.status);
    const horimetroInferior = equipamentoSelecionado !== undefined && manejo.horimetro !== "" && Number(manejo.horimetro) < equipamentoSelecionado.horimetro;
    const quantidadeInvalida = manejo.quantidade !== "" && (Number(manejo.quantidade) <= 0 || !Number.isFinite(Number(manejo.quantidade)));
    const saldoInsuficiente = loteSelecionado !== undefined && Number(manejo.quantidade) > loteSelecionado.saldo;
    const loteVencido = loteSelecionado?.status === "EXPIRED";
    const equipamentoIndisponivel = equipamentoSelecionado !== undefined && equipamentoSelecionado.status !== "AVAILABLE";
    const horimetroInvalido = manejo.horimetro !== "" && (!Number.isFinite(Number(manejo.horimetro)) || Number(manejo.horimetro) < 0);
    const formularioIncompleto = Object.entries(manejo).some(([campo, valor]) => campo !== "observacoes" && valor === "");
    const possui_dados_invalidos = safraEncerrada || horimetroInferior || horimetroInvalido || quantidadeInvalida || saldoInsuficiente || loteVencido || equipamentoIndisponivel
    const manejoInvalido = possui_dados_invalidos || formularioIncompleto || !safraSelecionada || !talhaoSeleciona || !insumoSelecionado || !loteSelecionado || !equipamentoSelecionado || carregando || carregandoLotes

    //booleanos para barra de conformidade
    const safraTalhaoValido = safraSelecionada && talhaoSeleciona && !safraEncerrada;
    const loteValido = loteSelecionado && (manejo.data !== "") && !loteVencido;
    const estoqueValido = insumoSelecionado && loteSelecionado && manejo.quantidade !== "" && !quantidadeInvalida && !saldoInsuficiente;
    const equipamentoValido = equipamentoSelecionado != undefined && !equipamentoIndisponivel;
    const horimetroValido = equipamentoSelecionado && (manejo.horimetro !== "") && !horimetroInvalido && !horimetroInferior;

    const conformidade = [safraTalhaoValido, loteValido, estoqueValido, equipamentoValido, horimetroValido];
    const numeros_de_validos = conformidade.filter(Boolean).length;
    const porcentagem_conformidade = (numeros_de_validos / 5) * 100;


    function limparFormulario() {
        setManejo({
            safra: "", talhao: "", atividade: "", insumo: "", lote: "",
            quantidade: "", data: "", equipamento: "", horimetro: "", observacoes: ""
        });
        setLotes([]);
        setErroLotes("");
        setCarregandoLotes(false);
    }

    async function registrarManejo(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();

        if (salvando) return;
        if (manejoInvalido) {
            setErro("Verifique os campos do formulário.");
            return;
        }

        setSalvando(true);
        setErro("");
        setMensagem("");

        try {
            const resposta = await consultarApi<ManejoApi>("/api/field-activities", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    harvest_id: manejo.safra,
                    equipment_id: manejo.equipamento,
                    activity_type: manejo.atividade,
                    activity_date: manejo.data,
                    hour_meter: Number(manejo.horimetro),
                    notes: manejo.observacoes.trim() || undefined,
                    items: [{ lot_id: manejo.lote, quantity: Number(manejo.quantidade) }]
                })
            });

            setMensagem(`Manejo registrado com sucesso. Custo: ${resposta.total_cost.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}.`);
            limparFormulario();

            // atualiza os saldos e a leitura do equipamento após o registro
            try {
                const [insumos, equipamentos] = await Promise.all([listarInsumos(), listarEquipamentos()]);
                setInsumos(insumos);
                setEquipamentos(equipamentos);
            } catch {
                setErro("Manejo registrado. Atualize a página para consultar os novos saldos.");
                setInsumos([]);
                setEquipamentos([]);
            }
        } catch (error) {
            setErro(error instanceof Error ? error.message : "Erro ao registrar manejo.");
        } finally {
            setSalvando(false);
        }
    }


    return (

        <div className="min-w-0 text-[#222522]">
            <div className="mx-auto flex w-full max-w-[1500px] flex-col gap-5">
                <header className="pb-1">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                            <p className="mb-2 text-xs text-[#667362]">Operação de Campo <span className="mx-1">›</span> Gestão de Insumos <span className="mx-1">›</span> <strong className="text-primary">Manejo &amp; Aplicação (UC05 / UC06)</strong></p>
                            <h1 className="text-2xl font-bold tracking-tight text-[#171917] sm:text-3xl">Apontamento de Manejo e Aplicação de Insumos</h1>
                            <p className="mt-1 text-sm leading-relaxed text-[#536052]">Controle de registros, alocação de maquinário e baixa de insumos no estoque.</p>
                        </div>
                        <span className="self-center inline-flex max-w-full items-center gap-2 rounded-lg border border-[#bdc7b9] bg-[#efeeeb] px-3 py-2 text-xs font-semibold"><FiCheckCircle className="shrink-0 text-primary" /> Protocolo: RF-013 / RF-021</span>
                    </div>
                </header>

                {carregando && <p role="status">Carregando insumos e equipamentos...</p>}
                {erroSafras && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-amber-900">Não foi possível carregar as safras e os talhões. Atualize a página para tentar novamente.</p>}
                {erro && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-900">{erro}</p>}
                {mensagem && <p role="status" className="rounded-lg bg-green-50 p-3 text-green-800">{mensagem}</p>}
                {/* Mensagens de alerta e erros*/}
                <section aria-label="Exemplos visuais de alertas" className="flex flex-col gap-3">
                    {safraEncerrada && (
                        <div className="flex items-start gap-3 rounded-r-lg border border-red-200 border-l-4 border-l-red-600 bg-[#fdeceb] p-4">
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-red-700 text-white">
                                <FiLock />
                            </span>
                            <div className="flex-1 text-red-900">
                                <span className="rounded-full bg-red-700 px-2 py-1 text-[10px] font-bold text-white">
                                    RF-021: SAFRA ENCERRADA
                                </span>
                                <h2 className="mt-2 text-sm font-bold">Safra encerrada</h2>
                                <p className="mt-1.5 text-sm leading-relaxed">
                                    Não é permitido registrar aplicações nesta safra.
                                </p>
                            </div>
                        </div>
                    )}

                    {horimetroInferior && (
                        <div className="flex items-start gap-3 rounded-r-lg border border-red-200 border-l-4 border-l-red-600 bg-[#fdeceb] p-4">
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-red-700 text-white">
                                <FiLock />
                            </span>
                            <div className="flex-1 text-red-900">
                                <span className="rounded-full bg-red-700 px-2 py-1 text-[10px] font-bold text-white">
                                    RF-029: HORÍMETRO INVÁLIDO
                                </span>
                                <h2 className="mt-2 text-sm font-bold">Leitura inválida</h2>
                                <p className="mt-1.5 text-sm leading-relaxed">
                                    O horímetro informado é inferior à última leitura.
                                </p>
                            </div>
                        </div>
                    )}

                    {quantidadeInvalida && (
                        <div className="flex items-start gap-3 rounded-r-lg border border-orange-200 border-l-4 border-l-orange-700 bg-[#fce9e0] p-4">
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-orange-800 text-white">
                                <FiAlertTriangle />
                            </span>
                            <div className="flex-1 text-orange-950">
                                <span className="rounded-full bg-orange-800 px-2 py-1 text-[10px] font-bold text-white">
                                    RF-014: QUANTIDADE INVÁLIDA
                                </span>
                                <h2 className="mt-2 text-sm font-bold">Quantidade inválida</h2>
                                <p className="mt-1.5 text-sm leading-relaxed">
                                    Informe uma quantidade maior que zero.
                                </p>
                            </div>
                        </div>
                    )}

                    {saldoInsuficiente && (
                        <div className="flex items-start gap-3 rounded-r-lg border border-orange-200 border-l-4 border-l-orange-700 bg-[#fce9e0] p-4">
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-orange-800 text-white">
                                <FiAlertTriangle />
                            </span>
                            <div className="flex-1 text-orange-950">
                                <span className="rounded-full bg-orange-800 px-2 py-1 text-[10px] font-bold text-white">
                                    FE01 / RF-017: ESTOQUE CRÍTICO
                                </span>
                                <h2 className="mt-2 text-sm font-bold">Saldo insuficiente no almoxarifado</h2>
                                <p className="mt-1.5 text-sm leading-relaxed">
                                    A quantidade informada excede o saldo disponível.
                                </p>
                            </div>
                        </div>
                    )}

                    {loteVencido && (
                        <div className="flex items-start gap-3 rounded-r-lg border border-red-200 border-l-4 border-l-red-600 bg-[#fdeceb] p-4">
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-red-700 text-white">
                                <FiLock />
                            </span>
                            <div className="flex-1 text-red-900">
                                <span className="rounded-full bg-red-700 px-2 py-1 text-[10px] font-bold text-white">
                                    RN02 / RF-020: LOTE VENCIDO
                                </span>
                                <h2 className="mt-2 text-sm font-bold">Lote vencido — aplicação bloqueada</h2>
                                <p className="mt-1.5 text-sm leading-relaxed">
                                    O sistema não permite registrar o consumo de lote vencido.
                                </p>
                            </div>
                            <FiInfo className="mt-1 shrink-0 text-red-700" />
                        </div>
                    )}

                    {formularioIncompleto && (
                        <div className="flex items-start gap-3 rounded-r-lg border border-orange-200 border-l-4 border-l-orange-700 bg-[#fce9e0] p-4">
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-orange-800 text-white">
                                <FiAlertTriangle />
                            </span>
                            <div className="flex-1 text-orange-950">
                                <span className="rounded-full bg-orange-800 px-2 py-1 text-[10px] font-bold text-white">
                                    CAMPOS PENDENTES
                                </span>
                                <h2 className="mt-2 text-sm font-bold">Formulário incompleto</h2>
                                <p className="mt-1.5 text-sm leading-relaxed">
                                    Preencha todos os campos obrigatórios.
                                </p>
                            </div>
                        </div>
                    )}
                </section>

                <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,2.1fr)_minmax(260px,1fr)]">
                    {/* aqui comeca o form */}
                    <form id="form-manejo" onSubmit={registrarManejo} className="flex min-w-0 flex-col gap-5">
                        <section className="rounded-xl border border-[#bdc7b9] bg-white p-4 shadow-sm sm:p-5">
                            <div className="mb-4 flex items-start gap-3 border-b border-[#dce4da] pb-3">
                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-green-100 font-bold text-primary">1</span>
                                <div className="flex-1"><h2 className="font-bold">Seleção de Safra e Talhão Ativo (RF-013)</h2><p className="mt-1 text-xs text-[#667362]">Identificação do talhão, cultura e ciclo produtivo.</p></div><span className="hidden shrink-0 rounded-full bg-green-100 px-2.5 py-1 text-xs font-semibold text-primary sm:inline">Obrigatório</span>
                            </div>
                            <div className="grid gap-4 sm:grid-cols-2">
                                <label className="flex flex-col gap-1.5 text-sm font-semibold sm:col-span-2">Safra vigente *
                                    <select name="safra" value={manejo.safra} onChange={x => setManejo({ ...manejo, safra: x.target.value, talhao: "" })} className={campo} required >
                                        <option value="" disabled>Selecione a safra...</option>
                                        {safras.map(safra =>
                                            <option key={safra.id} value={safra.id}>
                                                {safra.nome}
                                            </option>
                                        )}
                                    </select>
                                </label>
                                <label className="flex flex-col gap-1.5 text-sm font-semibold sm:col-span-2">Talhão georreferenciado *
                                    <select name="talhao" value={manejo.talhao} onChange={x => setManejo({ ...manejo, talhao: x.target.value })} className={campo} required >
                                        <option value="" disabled>Selecione o talhão...</option>
                                        {talhoesFiltrados.map(talhao =>
                                        (<option key={talhao.id} value={talhao.id}>
                                            {talhao.nome}
                                        </option>)
                                        )}
                                    </select>
                                </label>
                                <div className="grid grid-cols-2 gap-2 rounded-lg border border-[#dce4da] bg-[#f4f3f1] p-3 text-sm"><div><p className="text-[10px] uppercase text-[#667362]">Área total do talhão</p><p className="font-bold">{talhaoSeleciona?.area ?? "—"} ha</p></div><div><p className="text-[10px] uppercase text-[#667362]">Status da safra</p><p className="font-bold text-primary">{safraSelecionada?.status ?? "—"}</p></div></div>
                                <label className="flex flex-col gap-1.5 text-sm font-semibold">Finalidade do manejo *
                                    <select name="atividade" value={manejo.atividade} onChange={x => setManejo({ ...manejo, atividade: x.target.value })} className={campo} required >
                                        <option value="" disabled>Selecione a atividade...</option>
                                        <option value="monitoramento">Monitoramento</option>
                                        <option value="plantio">Plantio</option>
                                        <option value="manejo">Manejo geral</option>
                                    </select>
                                </label>
                            </div>
                        </section>

                        {/* Insumo a Aplicar e Rastreabilidade */}
                        <section className="rounded-xl border border-[#bdc7b9] bg-white p-4 shadow-sm sm:p-5">
                            <div className="mb-4 flex items-start gap-3 border-b border-[#dce4da] pb-3">
                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-green-100 font-bold text-primary">2</span>
                                <div className="flex-1"><h2 className="font-bold">Insumo a Aplicar e Rastreabilidade (RF-014)</h2><p className="mt-1 text-xs text-[#667362]">Estoque, almoxarifado e bloqueio de validade.</p></div>
                                <span className="hidden shrink-0 items-center gap-1 rounded-full bg-[#efeeeb] px-2.5 py-1 text-[10px] font-semibold text-[#536052] sm:flex"><FiPackage /> Almoxarifado</span>
                            </div>
                            <div className="grid gap-4 sm:grid-cols-2">
                                <label className="flex flex-col gap-1.5 text-sm font-semibold sm:col-span-2"><span className="flex flex-wrap justify-between gap-1">Produto / Insumo * <span className="text-xs font-normal text-[#667362]">Saldo atual: {insumoSelecionado?.saldo ?? "—"}</span></span>
                                    <select name="insumo" value={manejo.insumo} onChange={x => {
                                        setLotes([]);
                                        setErroLotes("");
                                        setCarregandoLotes(true);
                                        setManejo({ ...manejo, insumo: x.target.value, lote: "" });
                                    }} className={campo} required >
                                        <option value="" disabled>Selecione o insumo...</option>
                                        {insumos.map(insumo =>
                                            <option key={insumo.id} value={insumo.id}>
                                                {insumo.nome}
                                            </option>
                                        )}
                                    </select>
                                </label>
                                <label className="flex flex-col gap-1.5 text-sm font-semibold">Lote * (quando aplicável)
                                    <select name="lote" required disabled={!manejo.insumo || carregandoLotes} value={manejo.lote} onChange={x => setManejo({ ...manejo, lote: x.target.value })} className={campo} >
                                        <option value="" disabled>{carregandoLotes ? "Carregando lotes..." : "Selecione o lote..."}</option>
                                        {lotesFiltrados.map(lote =>
                                            <option key={lote.id} value={lote.id}>
                                                {lote.numero} — {lote.saldo} {insumoSelecionado?.unidade} {lote.status === "EXPIRED" ? "(Vencido)" : ""}
                                            </option>
                                        )}
                                    </select>
                                </label>
                                <div className="flex flex-col gap-1.5 text-sm font-semibold">Depósito de origem
                                    <p className="rounded-lg border border-[#bdc7b9] bg-[#f4f5f3] px-3 py-3 text-[#667362]">—</p>
                                </div>
                                {erroLotes && <p role="alert" className="text-xs text-red-700 sm:col-span-2">{erroLotes}</p>}
                                <p className="text-xs text-[#667362] sm:col-span-2">Validade do lote: {loteSelecionado ? loteSelecionado.validade?.split("-").reverse().join("/") || "Sem validade" : "—"}</p>
                                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#dce4da] bg-[#f4f5f3] p-3 sm:col-span-2">
                                    <p className="text-sm font-semibold">Saldo disponível no almoxarifado</p><span className="text-lg font-bold text-primary">{loteSelecionado?.saldo ?? insumoSelecionado?.saldo ?? "—"} {insumoSelecionado?.unidade}</span>
                                </div>
                            </div>
                        </section>

                        <section className="rounded-xl border border-[#bdc7b9] bg-white p-4 shadow-sm sm:p-5">
                            <div className="mb-4 flex items-start gap-3 border-b border-[#dce4da] pb-3">
                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-green-100 font-bold text-primary">3</span>
                                <div className="flex-1"><h2 className="font-bold">Quantidade Consumida (RF-014)</h2><p className="mt-1 text-xs text-[#667362]">Registro da quantidade total utilizada.</p></div><span className="hidden shrink-0 rounded bg-[#efeeeb] px-2 py-1 text-[10px] font-semibold text-primary sm:inline">Consulta de saldo</span>
                            </div>
                            <div className="grid gap-4 sm:grid-cols-3">
                                <label className="flex flex-col gap-1.5 text-sm font-semibold">Quantidade total consumida *
                                    <input name="quantidade" value={manejo.quantidade} onChange={x => setManejo({ ...manejo, quantidade: x.target.value })} type="number" min="0" step="any" className={campo} required placeholder="Informe a quantidade" />
                                </label>
                                <div className="flex flex-col gap-1.5 text-sm font-semibold">Unidade de medida<p className="rounded-lg border border-[#bdc7b9] bg-[#f4f5f3] px-3 py-3 font-normal text-[#667362]">{insumoSelecionado?.unidade ?? "—"}</p></div>
                                <div className="flex flex-col gap-1.5 text-sm font-semibold">Área registrada<p className="rounded-lg border border-[#bdc7b9] bg-[#f4f5f3] px-3 py-3 font-normal text-[#667362]">{talhaoSeleciona?.area ?? "—"}</p></div>
                            </div>
                            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#dce4da] bg-[#efeeeb] p-4 text-sm"><div className="flex items-center gap-3"><span className="rounded bg-white p-2 text-lg font-bold text-primary">Σ</span><div><p className="font-semibold">Resumo da quantidade registrada</p><p className="mt-1 text-xs text-[#667362]">{manejo.quantidade && insumoSelecionado ? `${manejo.quantidade} ${insumoSelecionado.unidade}` : "Aguardando preenchimento."}</p></div></div><div className="text-right"><p className="text-[10px] font-bold uppercase text-[#667362]">Disponibilidade</p><p className="text-lg font-bold text-[#667362]">{loteSelecionado && manejo.quantidade ? saldoInsuficiente || quantidadeInvalida || loteVencido ? "Indisponível" : "Disponível" : "—"}</p></div></div>
                        </section>

                        <section className="rounded-xl border border-[#bdc7b9] border-t-4 border-t-primary bg-white p-4 shadow-sm sm:p-5">
                            <div className="mb-4 flex items-start gap-3 border-b border-[#dce4da] pb-3">
                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-green-100 font-bold text-primary">4</span>
                                <div className="flex-1"><h2 className="font-bold">Data da Aplicação e Equipamento Utilizado (RF-015)</h2><p className="mt-1 text-xs text-[#667362]">Alocação de maquinário, data e leitura de horímetro.</p></div><span className="hidden rounded-full bg-green-100 px-2.5 py-1 text-xs font-semibold text-primary sm:inline">RF-028/029</span>
                            </div>
                            <div className="grid gap-4 sm:grid-cols-2">
                                <label className="flex flex-col gap-1.5 text-sm font-semibold"><span className="flex items-center gap-2"><FiCalendar /> Data de execução *</span>
                                    <input name="data" value={manejo.data} onChange={x => setManejo({ ...manejo, data: x.target.value })} type="date" required className={campo} />
                                </label>
                                <label className="flex flex-col gap-1.5 text-sm font-semibold">Equipamento utilizado *
                                    <select name="equipamento" value={manejo.equipamento} onChange={x => setManejo({ ...manejo, equipamento: x.target.value })} required className={campo} >
                                        <option value="" disabled>Selecione o equipamento...</option>
                                        {equipamentos.map(equipamento =>
                                            <option key={equipamento.id} value={equipamento.id}>
                                                {equipamento.nome} {equipamento.status !== "AVAILABLE" ? "(Indisponível)" : ""}
                                            </option>
                                        )}
                                    </select>
                                </label>
                            </div>
                            <div className="my-4 grid grid-cols-2 gap-3 rounded-lg border border-[#dce4da] bg-[#f4f5f3] p-3">
                                <div><p className="text-xs text-[#667362]">Último registro</p><p className="mt-1 text-xl font-bold"><span className="text-sm font-normal">{equipamentoSelecionado?.horimetro ?? "—"} h</span></p></div>
                                <div className="border-l border-[#bdc7b9] pl-3"><p className="text-xs text-[#667362]">Regra RF-029</p><p className="mt-1 flex items-center gap-1 text-sm font-semibold text-primary"><FiCheckCircle className="shrink-0" /> Não decrescente</p></div>
                            </div>
                            <label className="flex flex-col gap-1.5 text-sm font-semibold">Horímetro atual *
                                <div className="relative"><input name="horimetro" value={manejo.horimetro} onChange={x => setManejo({ ...manejo, horimetro: x.target.value })} type="number" min="0" step="any" required placeholder="Ex.: 1429,2" className={`${campo} pr-10 text-lg font-bold`} /><span className="absolute right-4 top-1/2 -translate-y-1/2 text-[#667362]">h</span></div>
                            </label>
                            <p className="mt-2 flex items-start gap-2 text-xs text-[#667362]"><FiInfo className="shrink-0" /> A leitura informada não pode ser inferior à última registrada.</p>
                        </section>

                        {/* Painel de conformidade, verifica se o form esta preenchido por completo ou parcial */}
                        <div aria-live="polite" />
                    </form>

                    <aside className="min-w-0 flex flex-col gap-4">
                        <section className="rounded-xl border border-[#bdc7b9] bg-white p-4 shadow-sm">
                            <div className="flex items-start justify-between gap-2 border-b border-[#bdc7b9] pb-3"><h2 className="flex items-center gap-2 font-bold"><FiCheckCircle className="shrink-0 text-primary" /> Validação do Manejo</h2><span className={`rounded px-2 py-1 text-[10px] font-bold uppercase ${possui_dados_invalidos ? "bg-red-100 text-red-700" : manejoInvalido ? "bg-yellow-100 text-yellow-700" : "bg-green-100 text-green-700"}`}>Status: {possui_dados_invalidos ? "Inválido" : manejoInvalido ? "Pendentes" : "Válido"}</span></div>
                            <ul className="mt-3 space-y-2 text-sm">

                                <CardValidacao
                                    titulo="Talhão e Safra"
                                    status={
                                        !safraSelecionada || !talhaoSeleciona
                                            ? "pendente"
                                            : safraEncerrada
                                                ? "invalido"
                                                : "valido"
                                    }
                                    mensagem={
                                        !safraSelecionada || !talhaoSeleciona
                                            ? "Aguardando preenchimento."
                                            : safraEncerrada
                                                ? "Safra inválida."
                                                : "Safra ativa."
                                    }
                                />

                                <CardValidacao
                                    titulo="Validade do Lote (RN02)"
                                    status={
                                        !loteSelecionado || manejo.data === ""
                                            ? "pendente"
                                            : loteVencido
                                                ? "invalido"
                                                : "valido"
                                    }
                                    mensagem={
                                        !loteSelecionado || manejo.data === ""
                                            ? "Aguardando preenchimento."
                                            : loteVencido
                                                ? "Lote inválido."
                                                : "Lote ativo."
                                    }
                                />

                                <CardValidacao
                                    titulo="Capacidade do Almoxarifado (FE01)"
                                    status={
                                        !insumoSelecionado || !loteSelecionado || manejo.quantidade === ""
                                            ? "pendente"
                                            : quantidadeInvalida || saldoInsuficiente
                                                ? "invalido"
                                                : "valido"
                                    }
                                    mensagem={
                                        !insumoSelecionado || !loteSelecionado || manejo.quantidade === ""
                                            ? "Aguardando preenchimento."
                                            : quantidadeInvalida || saldoInsuficiente
                                                ? "Quantidade inválida ou saldo insuficiente."
                                                : "Saldo suficiente."
                                    }
                                />

                                <CardValidacao
                                    titulo="Equipamento (RF-015)"
                                    status={
                                        !equipamentoSelecionado
                                            ? "pendente"
                                            : equipamentoIndisponivel ? "invalido" : "valido"
                                    }
                                    mensagem={
                                        !equipamentoSelecionado
                                            ? "Aguardando preenchimento."
                                            : equipamentoIndisponivel ? "Equipamento indisponível." : "Equipamento selecionado."
                                    }
                                />

                                <CardValidacao
                                    titulo="Horímetro (RF-029)"
                                    status={
                                        !equipamentoSelecionado || manejo.horimetro === ""
                                            ? "pendente"
                                            : horimetroInferior || horimetroInvalido
                                                ? "invalido"
                                                : "valido"
                                    }
                                    mensagem={
                                        !equipamentoSelecionado || manejo.horimetro === ""
                                            ? "Aguardando leitura."
                                            : horimetroInferior || horimetroInvalido
                                                ? "Horímetro inválido."
                                                : "Leitura válida."
                                    }
                                />

                            </ul>
                            <div className="mt-4 border-t border-[#bdc7b9] pt-3">
                                <div className="mb-2 flex flex-wrap justify-between gap-1 text-[10px] font-semibold uppercase text-[#667362]">
                                    <span>Conformidade do registro</span><span>{porcentagem_conformidade}%</span>
                                </div>
                                <div className="h-2 rounded-full bg-[#e9e8e5]">
                                    <div
                                        className="h-full rounded-full bg-green-600"
                                        style={{ width: `${porcentagem_conformidade}%` }}
                                    />

                                </div>
                            </div>
                        </section>
                        <section className="rounded-xl border border-[#bdc7b9] bg-white p-4 shadow-sm">
                            <h2 className="flex items-center gap-2 font-bold"><FiFileText className="text-primary" /> Receituário Agronômico</h2>
                            <dl className="mt-3 divide-y divide-[#dce4da] text-xs"><div className="flex justify-between gap-2 py-3"><dt className="text-[#667362]">Número da ART</dt><dd className="font-bold">—</dd></div><div className="flex justify-between gap-2 py-3"><dt className="text-[#667362]">Responsável técnico</dt><dd className="font-bold">—</dd></div><div className="flex justify-between gap-2 py-3"><dt className="text-[#667362]">CREA</dt><dd className="font-bold">—</dd></div></dl>
                            <p className="mt-2 rounded-lg bg-[#f4f5f3] p-3 text-xs text-[#667362]">Dados do receituário indisponíveis.</p>
                        </section>
                        <section className="rounded-xl border border-[#bdc7b9] bg-[#f2f1ef] p-4 shadow-sm">
                            <label className="flex flex-col gap-2 text-sm font-semibold">
                                <span className="flex items-center gap-2">
                                    <FiClipboard /> Observações do operador
                                </span>

                                <textarea
                                    form="form-manejo"
                                    value={manejo.observacoes} onChange={(x) => setManejo({ ...manejo, observacoes: x.target.value })}
                                    name="observacoes"
                                    rows={4}
                                    maxLength={500}
                                    className={`${campo} bg-white`}
                                    placeholder="Informações adicionais do registro..."
                                />
                            </label>
                        </section>
                    </aside>
                    <div className="flex flex-col gap-3 rounded-xl border border-[#bdc7b9] bg-white p-4 shadow-sm sm:flex-row sm:items-center xl:col-start-1">
                        <p className="flex flex-1 items-center gap-2 text-xs text-[#667362]"><FiLock className="shrink-0 text-primary" /> Ao confirmar, a movimentação será registrada para auditoria após validação.</p>
                        <button form="form-manejo" type="button" disabled={salvando} onClick={() => { limparFormulario(); setErro(""); setMensagem(""); }} className="rounded-lg bg-[#efeeeb] px-5 py-3 text-base font-semibold md:text-sm">Cancelar</button>
                        <button disabled={manejoInvalido || salvando} form="form-manejo" type="submit" className="flex items-center justify-center gap-2 rounded-lg bg-primary px-5 py-3 text-base font-semibold text-white hover:bg-darker-primary md:text-sm"><FiClipboard className="shrink-0" /> {salvando ? "Registrando..." : "Confirmar e Dar Baixa no Estoque"}</button>
                    </div>
                </div>
            </div>
        </div>
    );
}
