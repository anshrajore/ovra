import { createSupabaseServerClient } from "@/lib/supabase/server";

export class UnauthorizedError extends Error {
  readonly status = 401;

  constructor(message = "Authentication required") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

/**
 * Server-side authentication helper.
 * Validates the current Supabase user via auth.getUser() using the existing server client.
 * Throws UnauthorizedError when no valid session exists.
 */
export async function requireUser() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    throw new UnauthorizedError();
  }

  return user;
}
