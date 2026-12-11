"use client";

import { useRouter } from "next/navigation";
import { AuthGate } from "./AuthGate";

interface LoginClientProps {
  supabaseConfigured: boolean;
}

export function LoginClient({ supabaseConfigured }: LoginClientProps) {
  const router = useRouter();

  return (
    <AuthGate
      supabaseConfigured={supabaseConfigured}
      onAuthenticated={() => {
        router.push("/");
        router.refresh();
      }}
    />
  );
}
