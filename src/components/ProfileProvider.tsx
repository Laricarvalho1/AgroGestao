"use client";

import { createContext, useContext } from "react";
import type { Perfil } from "@/components/menus";

const ProfileContext = createContext<Perfil>("administrador");

export function ProfileProvider({
  perfil,
  children,
}: {
  perfil: Perfil;
  children: React.ReactNode;
}) {
  return <ProfileContext.Provider value={perfil}>{children}</ProfileContext.Provider>;
}

export function useProfile() {
  return useContext(ProfileContext);
}
