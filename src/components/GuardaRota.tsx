"use client";

import { usePathname } from "next/navigation";
import { useProfile } from "@/components/ProfileProvider";
import SemAcesso from "@/components/ui/SemAcesso";
import { perfilToRole, podeAcessarRota } from "@/lib/rbac";

export default function GuardaRota({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const perfil = useProfile();
  const role = perfilToRole(perfil);
  const { permitido, tela } = podeAcessarRota(role, pathname);

  if (!permitido) {
    return <SemAcesso tela={tela ?? "esta página"} />;
  }

  return <>{children}</>;
}