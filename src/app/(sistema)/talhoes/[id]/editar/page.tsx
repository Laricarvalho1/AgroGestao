// Tela de edição de talhão (RF-052B).
// A propriedade aparece só para leitura: muda-se o nome e a área.
// Mostra quanta área está livre, sem contar o próprio talhão (RN03).

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import AgButton from "@/components/AgButton";
import { getPlot, listPlots, updatePlot } from "@/lib/plots-api";
import { listProperties } from "@/lib/properties-api";
import { Plot } from "@/modules/plots/plot.entity";
import { Property } from "@/modules/properties/property.entity";

const classeCampo =
  "w-full rounded-lg border border-neutral-200 bg-white px-3 py-3 text-base outline-none transition focus:border-primary";

export default function EditarTalhao() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();

  const [talhao, setTalhao] = useState<Plot | null>(null);
  const [propriedades, setPropriedades] = useState<Property[]>([]);
  const [talhoes, setTalhoes] = useState<Plot[]>([]);
  const [nome, setNome] = useState("");
  const [area, setArea] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  useEffect(() => {
    Promise.all([getPlot(id), listProperties(), listPlots()])
      .then(([plot, properties, plots]) => {
        setTalhao(plot);
        setPropriedades(properties);
        setTalhoes(plots);
        setNome(plot.name);
        setArea(plot.area_hectares.toLocaleString("pt-BR"));
      })
      .catch((error: unknown) =>
        setErro(error instanceof Error ? error.message : "Erro ao carregar o talhão."),
      )
      .finally(() => setCarregando(false));
  }, [id]);

  // Área livre na propriedade, sem contar este talhão (RN03)
  const propriedade = propriedades.find((p) => p.id === talhao?.property_id);
  const ocupadaPorOutros = talhoes
    .filter((t) => t.property_id === talhao?.property_id && t.id !== id)
    .reduce((soma, t) => soma + t.area_hectares, 0);
  const disponivel = propriedade ? propriedade.total_area_hectares - ocupadaPorOutros : 0;

  async function salvar(e: React.SubmitEvent) {
    e.preventDefault();
    setErro("");

    if (!nome.trim() || !area) {
      setErro("Preencha todos os campos obrigatórios.");
      return;
    }

    const areaNumero = Number(area.replace(/\./g, "").replace(",", "."));
    if (!(areaNumero > 0)) {
      setErro("A área do talhão deve ser maior que zero.");
      return;
    }

    setSalvando(true);
    try {
      await updatePlot(id, { name: nome.trim(), area_hectares: areaNumero });
      router.push("/talhoes");
    } catch (error) {
      setErro(error instanceof Error ? error.message : "Erro ao salvar o talhão.");
      setSalvando(false);
    }
  }

  if (carregando) return <p className="text-neutral-500">Carregando...</p>;

  if (!talhao) {
    return (
      <div className="max-w-xl">
        {erro && <p className="mb-4 rounded-lg bg-red-50 p-3 text-red-700">{erro}</p>}
        <Link href="/talhoes" className="text-primary underline">Voltar para Talhões</Link>
      </div>
    );
  }

  return (
    <div className="max-w-xl">
      <h1 className="mb-6 text-2xl font-bold text-primary">Editar Talhão</h1>

      <form onSubmit={salvar} className="flex flex-col gap-4 rounded-2xl border border-neutral-200 bg-white p-6">
        <div>
          <p className="mb-2 text-neutral-700">Propriedade</p>
          <p className="rounded-lg bg-neutral-50 px-3 py-3 text-neutral-700">{propriedade?.name ?? "—"}</p>
        </div>

        {propriedade && (
          <p className="rounded-lg bg-green-50 p-3 text-primary">
            Área disponível para este talhão: <strong>{disponivel.toLocaleString("pt-BR")} ha</strong> de{" "}
            {propriedade.total_area_hectares.toLocaleString("pt-BR")} ha
          </p>
        )}

        <div>
          <label htmlFor="nome" className="mb-2 block text-neutral-700">
            Nome do talhão <span className="text-secondary">*</span>
          </label>
          <input id="nome" className={classeCampo} value={nome} onChange={(e) => setNome(e.target.value)} />
        </div>

        <div>
          <label htmlFor="area" className="mb-2 block text-neutral-700">
            Área (ha) <span className="text-secondary">*</span>
          </label>
          <input id="area" className={classeCampo} inputMode="decimal" value={area} onChange={(e) => setArea(e.target.value)} />
        </div>

        {erro && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">{erro}</p>}

        <AgButton disabled={salvando}>{salvando ? "Salvando..." : "Salvar alterações"}</AgButton>
        <Link href="/talhoes" className="text-center text-neutral-600 hover:text-neutral-900">
          Cancelar
        </Link>
      </form>
    </div>
  );
}
