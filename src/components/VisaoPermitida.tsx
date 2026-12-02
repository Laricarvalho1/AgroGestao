"use client";

import { useProfile } from "@/components/ProfileProvider";
import {
  perfilToRole,
  temPermissao,
  type Permissao,
} from "@/lib/rbac";

export function usePermissao(permissao: Permissao): boolean {
  const perfil = useProfile();
  return temPermissao(perfilToRole(perfil), permissao);
}

export function VisaoPermitida({
  permissao,
  fallback = null,
  children,
}: {
  permissao: Permissao;
  fallback?: React.ReactNode;
  children: React.ReactNode;
}) {
  const permitido = usePermissao(permissao);
  return permitido ? <>{children}</> : <>{fallback}</>;
}