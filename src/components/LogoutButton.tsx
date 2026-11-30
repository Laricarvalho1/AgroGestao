"use client";

import { MdLogout } from "react-icons/md";

type LogoutButtonProps = {
  className: string;
};

export default function LogoutButton({ className }: LogoutButtonProps) {
  return (
    <form action="/api/auth/logout" method="post">
      <button type="submit" className={className}>
        <MdLogout size={22} />
        Sair
      </button>
    </form>
  );
}
