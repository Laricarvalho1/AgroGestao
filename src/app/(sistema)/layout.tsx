// Junta o menu lateral para computador, a barra inferior para o celular e o conteudo da pagina

import Sidebar from "@/components/Sidebar";
import BottomNav from "@/components/BottomNav";
import { ProfileProvider } from "@/components/ProfileProvider";
import { getAuth } from "@/lib/auth";

export default async function LayoutSistema({ children }: { children: React.ReactNode }) {
  const auth = await getAuth();
  const perfil =
    auth?.role === "FIELD_MANAGER"
      ? "gerente"
      : auth?.role === "OPERATOR"
        ? "operador"
        : "administrador";

  return (
    <ProfileProvider perfil={perfil}>
      <div className="min-h-screen bg-neutral-50">
        <Sidebar />
        <BottomNav />
        <main className="p-4 pb-24 md:ml-64 md:p-8">{children}</main>
      </div>
    </ProfileProvider>
  );
}
