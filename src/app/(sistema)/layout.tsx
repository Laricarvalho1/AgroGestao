import { redirect } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import BottomNav from "@/components/BottomNav";
import GuardaRota from "@/components/GuardaRota";
import { ProfileProvider } from "@/components/ProfileProvider";
import { getAuth } from "@/lib/auth";
import { roleToPerfil } from "@/lib/rbac";

export default async function LayoutSistema({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await getAuth();
  if (!auth) {
    redirect("/auth/login");
  }

  const perfil = roleToPerfil(auth.role);

  return (
    <ProfileProvider perfil={perfil}>
      <div className="min-h-screen bg-neutral-50">
        <Sidebar />
        <BottomNav />
        <main className="p-4 pb-24 md:ml-64 md:p-8">
          <GuardaRota>{children}</GuardaRota>
        </main>
      </div>
    </ProfileProvider>
  );
}