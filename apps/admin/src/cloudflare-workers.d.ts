// Minimal typing for the Worker bindings this app uses; the repo does not
// install @cloudflare/workers-types. Add bindings here as wrangler.jsonc grows.
declare module 'cloudflare:workers' {
	interface MediaObjectBody {
		httpEtag: string;
		body: ReadableStream;
		httpMetadata?: { contentType?: string };
	}
	interface MediaBucket {
		get(key: string): Promise<MediaObjectBody | null>;
		put(
			key: string,
			value: ArrayBuffer | ArrayBufferView,
			options?: { httpMetadata?: { contentType?: string } },
		): Promise<unknown>;
		delete(key: string): Promise<void>;
	}
	export const env: { MEDIA: MediaBucket; MEDIA_CAP_BYTES?: string };
}
