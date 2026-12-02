// Itens do Menu de cada perfil

import type { IconType } from "react-icons";
import {
  MdAgriculture,
  MdAttachMoney,
  MdBarChart,
  MdBuild,
  MdDashboard,
  MdGrass,
  MdHandshake,
  MdHome,
  MdInventory,
  MdMap,
  MdPeople,
  MdPerson,
  MdShoppingCart,
} from "react-icons/md";

export type Perfil = "administrador" | "gerente" | "operador";

export type ItemMenu = {
  rotulo: string; // texto que aparece no menu
  href: string; // endereço da página
  icone: IconType; // ícone do react-icons
};

export const MENUS: Record<Perfil, ItemMenu[]> = {
  administrador: [
    { rotulo: "Início", href: "/inicio", icone: MdHome },
    { rotulo: "Dashboard", href: "/dashboard", icone: MdDashboard },
    { rotulo: "Propriedades e Talhões", href: "/propriedades", icone: MdMap },
    { rotulo: "Safras", href: "/safras", icone: MdGrass },
    { rotulo: "Insumos/Estoque", href: "/estoque", icone: MdInventory },
    { rotulo: "Frota", href: "/frota", icone: MdAgriculture },
    { rotulo: "Ordens de Serviço", href: "/ordens-servico", icone: MdBuild },
    { rotulo: "Fornecedores/Compras", href: "/compras", icone: MdShoppingCart },
    { rotulo: "Contratos/Vendas", href: "/contratos", icone: MdHandshake },
    { rotulo: "Financeiro", href: "/financeiro", icone: MdAttachMoney },
    { rotulo: "DRE Operacional", href: "/dre", icone: MdBarChart },
    { rotulo: "Usuários", href: "/usuarios", icone: MdPeople },
    { rotulo: "Minha Conta", href: "/perfil", icone: MdPerson },
  ],

  gerente: [
    { rotulo: "Início", href: "/inicio", icone: MdHome },
    { rotulo: "Estoque", href: "/estoque", icone: MdInventory },
    { rotulo: "Safras", href: "/safras", icone: MdGrass },
    { rotulo: "Frota", href: "/frota", icone: MdAgriculture },
    { rotulo: "Minha Conta", href: "/perfil", icone: MdPerson },
  ],

  operador: [
    { rotulo: "Início", href: "/inicio", icone: MdHome },
    { rotulo: "Insumos", href: "/manejo", icone: MdInventory },
    { rotulo: "Ordens de Serviço", href: "/ordens-servico", icone: MdBuild },
    { rotulo: "Colheita", href: "/colheita", icone: MdAgriculture },
    { rotulo: "Minha Conta", href: "/perfil", icone: MdPerson },
  ],
};

// Diz se o item do menu deve aparecer "aceso" na página atual
export function estaAtivo(href: string, caminhoAtual: string) {
  return caminhoAtual === href || caminhoAtual.startsWith(href + "/");
}