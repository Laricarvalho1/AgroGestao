// O que cada perfil vê e faz nas telas de Frota, Ordens de Serviço e Contratos.
// Só controla a interface: a API é quem protege de verdade.

"use client";

import { useProfile } from "@/components/ProfileProvider";
import type { Perfil } from "@/components/menus";

export function permissoesDo(perfil: Perfil) {
  const admin = perfil === "administrador";
  const gestao = admin || perfil === "gerente";

  return {
    perfil,
    verFrota: gestao,
    gerenciarFrota: gestao, // cadastrar, editar e excluir equipamentos
    abrirOrdens: true, // Operador também abre OS (Figma)
    gerenciarOrdens: gestao, // editar, concluir e excluir OS
    verCustosOrdens: gestao,
    verContratos: admin,
  };
}

export function usePermissoes() {
  return permissoesDo(useProfile());
}
