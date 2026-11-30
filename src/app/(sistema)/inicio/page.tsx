import Link from "next/link";
import {
  MdAgriculture,
  MdArrowForward,
  MdBarChart,
  MdGrass,
  MdInventory,
  MdMap,
} from "react-icons/md";
import { getAuth } from "@/lib/auth";

const atalhos = {
  ADMIN: [
    {
      href: "/dashboard",
      titulo: "Dashboard",
      descricao: "Indicadores de propriedades, talhões e safras.",
      Icone: MdBarChart,
    },
    {
      href: "/propriedades",
      titulo: "Propriedades",
      descricao: "Consulte propriedades e talhões cadastrados.",
      Icone: MdMap,
    },
    {
      href: "/safras",
      titulo: "Safras",
      descricao: "Acompanhe o planejamento e o andamento das safras.",
      Icone: MdGrass,
    },
    {
      href: "/estoque",
      titulo: "Estoque",
      descricao: "Consulte os insumos e seus níveis de estoque.",
      Icone: MdInventory,
    },
  ],
  FIELD_MANAGER: [
    {
      href: "/safras",
      titulo: "Safras",
      descricao: "Acompanhe o planejamento e o andamento das safras.",
      Icone: MdGrass,
    },
    {
      href: "/estoque",
      titulo: "Estoque",
      descricao: "Consulte os insumos e seus níveis de estoque.",
      Icone: MdInventory,
    },
  ],
  OPERATOR: [
    {
      href: "/colheita",
      titulo: "Colheita",
      descricao: "Acesse os registros de colheita.",
      Icone: MdAgriculture,
    },
    {
      href: "/manejo",
      titulo: "Insumos",
      descricao: "Consulte os insumos disponíveis para as atividades.",
      Icone: MdInventory,
    },
  ],
} as const;

const perfilLabel = {
  ADMIN: "Administrador",
  FIELD_MANAGER: "Gerente",
  OPERATOR: "Operador",
} as const;

export default async function InicioPage() {
  const auth = await getAuth();
  const role = auth?.role ?? "ADMIN";
  const primeiroNome = auth?.name.trim().split(/\s+/)[0];

  return (
    <div className="mx-auto max-w-6xl">
      <section className="overflow-hidden rounded-2xl bg-primary text-white shadow-sm">
        <div className="flex flex-col gap-6 p-6 sm:p-8 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm font-medium text-white/75">{perfilLabel[role]}</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight">
              Olá{primeiroNome ? `, ${primeiroNome}` : ""}
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-white/85 sm:text-base">
              Acesse as ferramentas da sua rotina e acompanhe a gestão da fazenda.
            </p>
          </div>
          {role === "ADMIN" && (
            <Link
              href="/dashboard"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-primary transition-colors hover:bg-green-50"
            >
              Ver dashboard
              <MdArrowForward size={18} />
            </Link>
          )}
        </div>
      </section>

      <section className="mt-8">
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-neutral-900">Acesso rápido</h2>
          <p className="mt-1 text-sm text-neutral-500">
            Atalhos para as áreas mais usadas do sistema.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {atalhos[role].map(({ href, titulo, descricao, Icone }) => (
            <Link
              key={href}
              href={href}
              className="group rounded-xl border border-neutral-200 bg-white p-5 transition-colors hover:border-primary hover:bg-green-50/50"
            >
              <span className="flex size-11 items-center justify-center rounded-lg bg-green-50 text-primary">
                <Icone size={23} />
              </span>
              <h3 className="mt-4 font-semibold text-neutral-900">{titulo}</h3>
              <p className="mt-1 min-h-10 text-sm leading-5 text-neutral-500">{descricao}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary">
                Acessar
                <MdArrowForward
                  size={17}
                  className="transition-transform group-hover:translate-x-1"
                />
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
