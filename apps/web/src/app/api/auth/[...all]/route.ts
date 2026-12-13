import { getAuth, isAuthEnabled } from "@/lib/auth/server";
import { type NextRequest, NextResponse } from "next/server";
import { toNextJsHandler } from "better-auth/next-js";

function buildAuthDisabledResponse() {
	return NextResponse.json(
		{
			error:
				"Auth is disabled. Set DATABASE_URL and BETTER_AUTH_SECRET to enable auth.",
		},
		{ status: 503 },
	);
}

let cachedHandlers: ReturnType<typeof toNextJsHandler> | null = null;

function getAuthHandlers() {
	if (!isAuthEnabled()) {
		return null;
	}
	if (!cachedHandlers) {
		cachedHandlers = toNextJsHandler(getAuth());
	}
	return cachedHandlers;
}

export async function GET(request: NextRequest) {
	const handlers = getAuthHandlers();
	return handlers ? handlers.GET(request) : buildAuthDisabledResponse();
}

export async function POST(request: NextRequest) {
	const handlers = getAuthHandlers();
	return handlers ? handlers.POST(request) : buildAuthDisabledResponse();
}
