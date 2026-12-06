import viteReact from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

/**
 * Separate from `vite.config.ts` on purpose: the app's config runs the
 * cloudflare and tanstackStart plugins, which want a Worker to boot and crash
 * the test runner ("depsOptimizer is required in dev mode"). Same split as
 * `apps/website`. The units worth testing here are plain modules.
 */
export default defineConfig({
	resolve: { tsconfigPaths: true },
	plugins: [viteReact()],
	test: {
		environment: 'node',
		include: ['src/**/*.test.{ts,tsx}'],
	},
});
