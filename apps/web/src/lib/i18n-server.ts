import deTranslation from "../../public/locales/de/translation.json";
import enTranslation from "../../public/locales/en/translation.json";
import esTranslation from "../../public/locales/es/translation.json";
import frTranslation from "../../public/locales/fr/translation.json";
import idTranslation from "../../public/locales/id/translation.json";
import itTranslation from "../../public/locales/it/translation.json";
import jaTranslation from "../../public/locales/ja/translation.json";
import koTranslation from "../../public/locales/ko/translation.json";
import ptTranslation from "../../public/locales/pt/translation.json";
import ruTranslation from "../../public/locales/ru/translation.json";
import viTranslation from "../../public/locales/vi/translation.json";
import zhTranslation from "../../public/locales/zh/translation.json";
import { i18nConfig } from "../i18n.config";

type TranslationDict = Record<string, string>;
type MessagesMap = Record<string, TranslationDict>;

const LOCALE_TRANSLATIONS: Record<string, TranslationDict> = {
	en: enTranslation,
	zh: zhTranslation,
	ja: jaTranslation,
	ko: koTranslation,
	es: esTranslation,
	pt: ptTranslation,
	fr: frTranslation,
	de: deTranslation,
	id: idTranslation,
	vi: viTranslation,
	ru: ruTranslation,
	it: itTranslation,
};

const CRC32_TABLE = (() => {
	const table = new Uint32Array(256);
	for (let i = 0; i < 256; i++) {
		let c = i;
		for (let j = 0; j < 8; j++) {
			c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
		}
		table[i] = c >>> 0;
	}
	return table;
})();

const textEncoder = new TextEncoder();

function crc32(input: string): number {
	const bytes = textEncoder.encode(input);
	let crc = 0xffffffff;
	for (let i = 0; i < bytes.length; i++) {
		crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
	}
	return (crc ^ 0xffffffff) >>> 0;
}

function hashKey(text: string): string {
	return `k${crc32(text).toString(16)}`;
}

export function resolveLocale(locale?: string): string {
	if (locale && locale in LOCALE_TRANSLATIONS) {
		return locale;
	}
	return i18nConfig.defaultLocale;
}

/**
 * Load locale messages from statically bundled JSON instead of runtime fs reads,
 * so SSR routes work reliably on serverless runtimes like Cloudflare Workers.
 */
export function getServerMessages(locale?: string): MessagesMap {
	const resolved = resolveLocale(locale);
	return {
		translation:
			LOCALE_TRANSLATIONS[resolved] ??
			LOCALE_TRANSLATIONS[i18nConfig.defaultLocale] ??
			{},
	};
}

export function getServerTranslation(locale?: string) {
	const resolved = resolveLocale(locale);
	const messages = getServerMessages(resolved);

	function t(key: string, options?: Record<string, unknown>): string {
		try {
			const parts = key.split("::");
			const hashed = hashKey(key);
			let defaultValue = key;
			let ns =
				typeof options?.ns === "string" ? options.ns : "translation";

			if (parts.length === 2) {
				ns = parts[0];
				defaultValue = parts[1];
			}

			const nsMessages = messages[ns];
			const translated = nsMessages?.[hashed];
			if (translated && translated !== "") {
				let result = translated;
				if (options) {
					for (const [k, v] of Object.entries(options)) {
						if (k === "ns") continue;
						result = result.replace(
							new RegExp(`\\{\\{${k}\\}\\}`, "g"),
							String(v),
						);
					}
				}
				return result;
			}
			return defaultValue;
		} catch (error) {
			console.error("[i18n]", error);
			return key;
		}
	}

	return { t, locale: resolved };
}
