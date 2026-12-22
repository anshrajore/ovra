import { redirect } from "next/navigation";
import { requireUser, UnauthorizedError } from "@/lib/auth/require-user";

export const dynamic = "force-dynamic";

/**
 * Mandatory server-side authentication boundary for all private OVRA routes.
 * Even if middleware is bypassed, private application UI never renders without a verified Supabase user.
 */
export default async function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  try {
    await requireUser();
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      redirect("/auth/login");
    }
    throw err;
  }

  return <>{children}</>;
}
