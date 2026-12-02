// Filtra os talhões por fazenda

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { listPlots } from "@/lib/plots-api";
import { listProperties } from "@/lib/properties-api";
import { Plot } from "@/modules/plots/plot.entity";
import { Property } from "@/modules/properties/property.entity";

export default function Talhoes() {
  const [talhoes, setTalhoes] = useState<Plot[]>([]);
  const [propriedades, setPropriedades] = useState<Property[]>([]);
  const [filtro, setFiltro] = useState(""); // "" = todas as propriedades
  const [erro, setErro] = useState("");
  const [busca, setBusca] = useState("");

  // Ignora maiúsculas e acentos
  function normalizar(texto: string) {
    return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  }

  useEffect(() => {
    Promise.all([listPlots(), listProperties()])
      .then(([plots, properties]) => {
        setTalhoes(plots);
        setPropriedades(properties);
      })
      .catch((error: unknown) =>
        setErro(error instanceof Error ? error.message : "Erro ao carregar talhões."),
      );
  }, []);

  // Descobre o nome da fazenda a partir do id
  function nomeDaPropriedade(id: string) {
    return propriedades.find((p) => p.id === id)?.name ?? "—";
  }

  // Filtra pela propriedade escolhida E pelo nome digitado (RI-007)
  const talhoesFiltrados = talhoes.filter(
    (t) => (!filtro || t.property_id === filtro) && normalizar(t.name).includes(normalizar(busca)),
  );
  
  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <h1 className="text-2xl font-bold text-primary">Talhões</h1>
        <Link
          href="/talhoes/novo"
          className="rounded-xl bg-primary px-4 py-3 text-center text-white transition hover:bg-darker-primary"
        >
          + Novo Talhão
        </Link>
      </div>

      {erro && <p className="mb-4 rounded-lg bg-red-50 p-3 text-red-700">{erro}</p>}

      {/* Busca e filtro no topo (RI-007): lado a lado no computador, um embaixo do outro no celular */}
      <div className="mb-6 flex flex-col gap-3 md:flex-row">
        <input
          type="search"
          aria-label="Buscar talhão"
          placeholder="Buscar talhão pelo nome..."
          className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-3 text-base md:w-80"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
        <select
          aria-label="Filtrar por propriedade"
          className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-3 text-base md:w-80"
          value={filtro}
          onChange={(e) => setFiltro(e.target.value)}
        >
          <option value="">Todas as propriedades</option>
          {propriedades.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {talhoesFiltrados.length === 0 && (
        <div className="rounded-2xl border border-neutral-200 bg-white p-8 text-center">
          <p className="text-lg font-medium">Nenhum talhão encontrado</p>
          <p className="mt-1 text-neutral-500">Cadastre talhões para poder abrir safras.</p>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {talhoesFiltrados.map((t) => (
          <div key={t.id} className="rounded-2xl border border-neutral-200 border-t-4 border-t-primary bg-white p-4">
            <h2 className="text-xl font-semibold">{t.name}</h2>
            <p className="text-neutral-500">{nomeDaPropriedade(t.property_id)}</p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <p className="text-sm text-neutral-500">Área</p>
                <p className="font-semibold">
                  {t.area_hectares.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} ha
                </p>
              </div>
            </div>
            <Link
              href={`/talhoes/${t.id}/editar`}
              className="mt-4 inline-block rounded-xl border border-primary px-4 py-2 text-primary transition hover:bg-green-50"
            >
              Editar
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
