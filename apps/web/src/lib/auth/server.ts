import { betterAuth, type RateLimit } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { Redis } from "@upstash/redis";
import { db } from "@/lib/db";
import { webEnv } from "@cutia/env/web";

function isAuthConfigured() {
	return Boolean(webEnv.DATABASE_URL && webEnv.BETTER_AUTH_SECRET);
}

function createAuth() {
	if (!isAuthConfigured()) {
		throw new Error(
			"Auth is disabled. Set DATABASE_URL and BETTER_AUTH_SECRET to enable auth.",
		);
	}

	const redisUrl = webEnv.UPSTASH_REDIS_REST_URL;
	const redisToken = webEnv.UPSTASH_REDIS_REST_TOKEN;
	const redis =
		redisUrl && redisToken
			? new Redis({
					url: redisUrl,
					token: redisToken,
				})
			: null;

	return betterAuth({
		database: drizzleAdapter(db, {
			provider: "pg",
			usePlural: true,
		}),
		secret: webEnv.BETTER_AUTH_SECRET,
		user: {
			deleteUser: {
				enabled: true,
			},
		},
		emailAndPassword: {
			enabled: true,
		},
		...(redis
			? {
					rateLimit: {
						storage: "secondary-storage" as const,
						customStorage: {
							get: async (key: string) => {
								const value = await redis.get(key);
								return value as RateLimit | undefined;
							},
							set: async (key: string, value: RateLimit) => {
								await redis.set(key, value);
							},
						},
					},
				}
			: {}),
		baseURL: webEnv.NEXT_PUBLIC_SITE_URL,
		appName: "Cutia",
		trustedOrigins: [webEnv.NEXT_PUBLIC_SITE_URL],
	});
}

let authInstance: ReturnType<typeof betterAuth> | null = null;

export function getAuth() {
	if (!authInstance) {
		authInstance = createAuth();
	}

	return authInstance;
}

export const auth = new Proxy({} as ReturnType<typeof betterAuth>, {
	get(_target, property, receiver) {
		return Reflect.get(getAuth() as object, property, receiver);
	},
}) as ReturnType<typeof betterAuth>;

export function isAuthEnabled() {
	return isAuthConfigured();
}

export type Auth = ReturnType<typeof getAuth>;
