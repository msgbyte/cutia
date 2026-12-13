import { z } from "zod";

const optionalString = z.preprocess(
	(value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
	z.string().optional(),
);

const optionalUrl = z.preprocess(
	(value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
	z.url().optional(),
);

const webEnvSchema = z.object({
	// Node
	NODE_ENV: z.enum(["development", "production", "test"]).default("production"),
	ANALYZE: optionalString,
	NEXT_RUNTIME: z.enum(["nodejs", "edge"]).optional(),

	// Public
	NEXT_PUBLIC_SITE_URL: z.preprocess(
		(value) =>
			typeof value === "string" && value.trim() === "" ? undefined : value,
		z.url().default("http://localhost:3000"),
	),

	// Server
	DATABASE_URL: z.preprocess(
		(value) =>
			typeof value === "string" && value.trim() === "" ? undefined : value,
		z
			.string()
			.startsWith("postgres://")
			.or(z.string().startsWith("postgresql://"))
			.optional(),
	),

	BETTER_AUTH_SECRET: optionalString,
	UPSTASH_REDIS_REST_URL: optionalUrl,
	UPSTASH_REDIS_REST_TOKEN: optionalString,
	FREESOUND_CLIENT_ID: optionalString,
	FREESOUND_API_KEY: optionalString,

	// Cloudflare R2
	R2_ACCOUNT_ID: optionalString,
	R2_ACCESS_KEY_ID: optionalString,
	R2_SECRET_ACCESS_KEY: optionalString,
	R2_BUCKET_NAME: optionalString,
	R2_PUBLIC_URL: optionalString,
});

export type WebEnv = z.infer<typeof webEnvSchema>;

export function getWebEnv(): WebEnv {
	return webEnvSchema.parse(process.env);
}

// Proxy reads process.env dynamically so runtime secrets injected per-request
// (e.g. on Cloudflare Workers) are always resolved instead of frozen at import time.
export const webEnv: WebEnv = new Proxy({} as WebEnv, {
	get(_target, property) {
		const env = getWebEnv();
		return Reflect.get(env, property);
	},
	ownKeys() {
		return Reflect.ownKeys(getWebEnv());
	},
	getOwnPropertyDescriptor(_target, property) {
		const env = getWebEnv();
		return Reflect.getOwnPropertyDescriptor(env, property);
	},
});
