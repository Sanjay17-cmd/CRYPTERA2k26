import { z } from "zod";

const envSchema = z.object({
  ENVIRONMENT: z.enum(["development", "staging", "production"]).default("development"),
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.url(),
  CORS_ORIGINS: z.string().optional(),
});

export type ApiEnv = z.infer<typeof envSchema>;

export function validateEnv(env: Record<string, string | undefined>): ApiEnv {
  return envSchema.parse(env);
}
