import { z } from "zod";

export const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1).optional(),
  DATABASE_URL: z.string().min(1).optional(),
  OVRA_CREDENTIAL_KEK: z.string().min(32).optional(),
  OVRA_WEBHOOK_SECRET: z.string().min(16).optional(),
  REDIS_URL: z.string().optional(),
  SENTRY_DSN: z.string().optional(),
  OTEL_EXPORTER_OTLP_ENDPOINT: z.string().optional(),
});

export function validateEnv(env: NodeJS.ProcessEnv = process.env) {
  const parsed = EnvSchema.safeParse(env);
  if (!parsed.success) {
    throw new Error(`Invalid environment configuration: ${parsed.error.message}`);
  }
  if (env.NODE_ENV === "production") {
    const requiredProd = ["DATABASE_URL", "OVRA_CREDENTIAL_KEK", "NEXT_PUBLIC_SUPABASE_URL"] as const;
    for (const key of requiredProd) {
      if (!env[key]) {
        throw new Error(`Missing required production environment variable: ${key}`);
      }
    }
  }
  return parsed.data;
}
