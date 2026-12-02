import type { Perfil } from "@/components/menus";
import type { UserRole } from "@/modules/users/user.entity";

export type Permissao =
  | "usuarios:gerenciar"
  | "dashboard:visualizar"
  | "financeiro:visualizar"
  | "financeiro:gerenciar"
  | "dre:visualizar"
  | "contratos:visualizar"
  | "contratos:gerenciar"
  | "compras:visualizar"
  | "territorio:visualizar"
  | "territorio:editar"
  | "territorio:excluir"
  | "estoque:visualizar"
  | "estoque:gerenciar"
  | "frota:visualizar"
  | "frota:gerenciar"
  | "os:visualizar"
  | "os:gerenciar"
  | "os:encerrar"
  | "manejo:registrar"
  | "colheita:visualizar"
  | "colheita:registrar"
  | "perfil:gerenciar";

export const PERMISSOES_POR_PERFIL: Record<UserRole, readonly Permissao[]> = {
  ADMIN: [
    "usuarios:gerenciar",
    "dashboard:visualizar",
    "financeiro:visualizar",
    "financeiro:gerenciar",
    "dre:visualizar",
    "contratos:visualizar",
    "contratos:gerenciar",
    "compras:visualizar",
    "territorio:visualizar",
    "territorio:editar",
    "territorio:excluir",
    "estoque:visualizar",
    "estoque:gerenciar",
    "frota:visualizar",
    "frota:gerenciar",
    "os:visualizar",
    "os:gerenciar",
    "os:encerrar",
    "manejo:registrar",
    "colheita:visualizar",
    "colheita:registrar",
    "perfil:gerenciar",
  ],
  FIELD_MANAGER: [
    "territorio:visualizar",
    "territorio:editar",
    "estoque:visualizar",
    "estoque:gerenciar",
    "frota:visualizar",
    "frota:gerenciar",
    "os:visualizar",
    "os:gerenciar",
    "manejo:registrar",
    "colheita:visualizar",
    "colheita:registrar",
    "perfil:gerenciar",
  ],
  OPERATOR: [
    "territorio:visualizar",
    "estoque:visualizar",
    "frota:visualizar",
    "os:visualizar",
    "manejo:registrar",
    "colheita:visualizar",
    "colheita:registrar",
    "perfil:gerenciar",
  ],
};

interface RegraRota {
  prefixo: string;
  perfis: readonly UserRole[];
  tela: string;
}

export const REGRAS_ROTAS: readonly RegraRota[] = [
  { prefixo: "/inicio", perfis: ["ADMIN", "FIELD_MANAGER", "OPERATOR"], tela: "a página inicial" },
  { prefixo: "/perfil", perfis: ["ADMIN", "FIELD_MANAGER", "OPERATOR"], tela: "Minha Conta" },
  { prefixo: "/dashboard", perfis: ["ADMIN"], tela: "o Dashboard Administrativo" },
  { prefixo: "/usuarios", perfis: ["ADMIN"], tela: "a gestão de usuários" },
  { prefixo: "/financeiro", perfis: ["ADMIN"], tela: "o módulo Financeiro" },
  { prefixo: "/dre", perfis: ["ADMIN"], tela: "o DRE Operacional" },
  { prefixo: "/contratos", perfis: ["ADMIN"], tela: "Contratos e Vendas" },
  { prefixo: "/compras", perfis: ["ADMIN"], tela: "Fornecedores e Compras" },
  { prefixo: "/propriedades", perfis: ["ADMIN", "FIELD_MANAGER"], tela: "Propriedades e Talhões" },
  { prefixo: "/talhoes", perfis: ["ADMIN", "FIELD_MANAGER"], tela: "Talhões" },
  { prefixo: "/safras", perfis: ["ADMIN", "FIELD_MANAGER"], tela: "Safras" },
  { prefixo: "/estoque", perfis: ["ADMIN", "FIELD_MANAGER"], tela: "Insumos e Estoque" },
  { prefixo: "/frota", perfis: ["ADMIN", "FIELD_MANAGER"], tela: "Frota e Equipamentos" },
  { prefixo: "/ordens-servico", perfis: ["ADMIN", "FIELD_MANAGER", "OPERATOR"], tela: "Ordens de Serviço" },
  { prefixo: "/manejo", perfis: ["ADMIN", "FIELD_MANAGER", "OPERATOR"], tela: "o apontamento de Manejo" },
  { prefixo: "/colheita", perfis: ["ADMIN", "FIELD_MANAGER", "OPERATOR"], tela: "o apontamento de Colheita" },
];

export function roleToPerfil(role: UserRole): Perfil {
  if (role === "FIELD_MANAGER") return "gerente";
  if (role === "OPERATOR") return "operador";
  return "administrador";
}

export function perfilToRole(perfil: Perfil): UserRole {
  if (perfil === "gerente") return "FIELD_MANAGER";
  if (perfil === "operador") return "OPERATOR";
  return "ADMIN";
}

export function temPermissao(role: UserRole, permissao: Permissao): boolean {
  return PERMISSOES_POR_PERFIL[role].includes(permissao);
}

export function podeAcessarRota(
  role: UserRole,
  pathname: string,
): { permitido: boolean; tela?: string } {
  const regra = REGRAS_ROTAS.find(
    (r) => pathname === r.prefixo || pathname.startsWith(`${r.prefixo}/`),
  );

  if (!regra) {
    return { permitido: true };
  }

  return {
    permitido: regra.perfis.includes(role),
    tela: regra.tela,
  };
}