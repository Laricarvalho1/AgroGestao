// Tela de edição de propriedade (RF-050).
// Abre com os dados atuais preenchidos e usa as mesmas validações do cadastro.

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import AgButton from "@/components/AgButton";
import { getProperty, updateProperty } from "@/lib/properties-api";

const classeCampo =
  "w-full rounded-lg border border-neutral-200 px-3 py-3 text-base outline-none transition focus:border-primary";

export default function EditarPropriedade() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>(); // pega o id do endereço

  const [nome, setNome] = useState("");
  const [localizacao, setLocalizacao] = useState("");
  const [area, setArea] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  // Busca a propriedade e preenche o formulário
  useEffect(() => {
    getProperty(id)
      .then((p) => {
        setNome(p.name);
        setLocalizacao(p.location ?? "");
        setArea(p.total_area_hectares.toLocaleString("pt-BR")); // 450.5 -> "450,5"
      })
      .catch((error: unknown) =>
        setErro(error instanceof Error ? error.message : "Erro ao carregar a propriedade."),
      )
      .finally(() => setCarregando(false));
  }, [id]);

  async function salvar(e: React.SubmitEvent) {
    e.preventDefault();
    setErro("");

    // "1.250,5" -> 1250.5
    const areaNumero = Number(area.replace(/\./g, "").replace(",", "."));
    if (!nome.trim() || !localizacao.trim()) {
      setErro("Preencha todos os campos obrigatórios.");
      return;
    }
    if (!(areaNumero > 0)) {
      setErro("A área total deve ser maior que zero.");
      return;
    }

    setSalvando(true);
    try {
      await updateProperty(id, {
        name: nome.trim(),
        location: localizacao.trim(),
        total_area_hectares: areaNumero,
      });
      router.push("/propriedades");
    } catch (error) {
      // Ex.: área menor que a soma dos talhões (RN03) -> a API recusa
      setErro(error instanceof Error ? error.message : "Erro ao salvar a propriedade.");
      setSalvando(false);
    }
  }

  if (carregando) return <p className="text-neutral-500">Carregando...</p>;

  return (
    <div className="max-w-xl">
      <h1 className="mb-6 text-2xl font-bold text-primary">Editar Propriedade</h1>

      <form onSubmit={salvar} className="flex flex-col gap-4 rounded-2xl border border-neutral-200 bg-white p-6">
        <div>
          <label htmlFor="nome" className="mb-2 block text-neutral-700">
            Nome da propriedade <span className="text-secondary">*</span>
          </label>
          <input id="nome" className={classeCampo} value={nome} onChange={(e) => setNome(e.target.value)} />
        </div>

        <div>
          <label htmlFor="localizacao" className="mb-2 block text-neutral-700">
            Localização <span className="text-secondary">*</span>
          </label>
          <input id="localizacao" className={classeCampo} value={localizacao} onChange={(e) => setLocalizacao(e.target.value)} />
        </div>

        <div>
          <label htmlFor="area" className="mb-2 block text-neutral-700">
            Área total (ha) <span className="text-secondary">*</span>
          </label>
          <input id="area" className={classeCampo} inputMode="decimal" value={area} onChange={(e) => setArea(e.target.value)} />
          <p className="mt-1 text-sm text-neutral-500">
            Não pode ficar menor que a soma das áreas dos talhões.
          </p>
        </div>

        {erro && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">{erro}</p>}

        <AgButton disabled={salvando}>{salvando ? "Salvando..." : "Salvar alterações"}</AgButton>
        <Link href="/propriedades" className="text-center text-neutral-600 hover:text-neutral-900">
          Cancelar
        </Link>
      </form>
    </div>
  );
}
