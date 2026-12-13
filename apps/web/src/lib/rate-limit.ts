import { webEnv } from "@cutia/env/web";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

let cachedRateLimit: {
	url: string;
	token: string;
	limiter: Ratelimit;
} | null = null;

function getRateLimit(): Ratelimit | null {
	const url = webEnv.UPSTASH_REDIS_REST_URL;
	const token = webEnv.UPSTASH_REDIS_REST_TOKEN;

	if (!url || !token) {
		return null;
	}

	if (
		!cachedRateLimit ||
		cachedRateLimit.url !== url ||
		cachedRateLimit.token !== token
	) {
		const redis = new Redis({ url, token });
		cachedRateLimit = {
			url,
			token,
			limiter: new Ratelimit({
				redis,
				limiter: Ratelimit.slidingWindow(100, "1 m"), // 100 requests per minute
				analytics: true,
				prefix: "rate-limit",
			}),
		};
	}

	return cachedRateLimit.limiter;
}

function getClientIp(request: Request): string {
	const cfIp = request.headers.get("cf-connecting-ip");
	if (cfIp) {
		return cfIp.trim();
	}

	const forwardedFor = request.headers.get("x-forwarded-for");
	if (forwardedFor) {
		const firstIp = forwardedFor.split(",")[0]?.trim();
		if (firstIp) {
			return firstIp;
		}
	}

	return "anonymous";
}

export async function checkRateLimit({ request }: { request: Request }) {
	const limiter = getRateLimit();
	if (!limiter) {
		return { success: true, limited: false };
	}

	const ip = getClientIp(request);
	const { success } = await limiter.limit(ip);
	return { success, limited: !success };
}
