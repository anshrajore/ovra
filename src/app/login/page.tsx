import { redirect } from "next/navigation";
import { sanitizeRedirectPath } from "@/lib/auth/safe-redirect";

export default async function LoginAliasPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  if (next) {
    const safeNext = sanitizeRedirectPath(next, "/studio");
    redirect(`/auth/login?next=${encodeURIComponent(safeNext)}`);
  }
  redirect("/auth/login");
}
