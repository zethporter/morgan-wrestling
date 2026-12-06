import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import { betterAuth } from 'better-auth';
import {
	admin as adminPlugin,
	oneTap,
	organization,
	twoFactor,
} from 'better-auth/plugins';
import { tanstackStartCookies } from 'better-auth/tanstack-start';
import type { createAuthDb } from './db';
import { ac, roles } from './permissions';
import * as authSchema from './schema';

export type AuthPlugin = Parameters<typeof betterAuth>[0]['plugins'][number];

export interface AuthConfig {
	db: ReturnType<typeof createAuthDb>;
	appName?: string;
	adminUserIds?: string[];
	plugins?: AuthPlugin[];
	emailAndPassword?: {
		enabled?: boolean;
	};
}

export function createAuth(config: AuthConfig) {
	const {
		db,
		appName = 'Morgan Wrestling Admin',
		adminUserIds = [],
		plugins: customPlugins = [],
	} = config;

	return betterAuth({
		database: drizzleAdapter(db, {
			provider: 'sqlite',
			schema: authSchema,
		}),
		appName,
		baseURL: process.env.BETTER_AUTH_URL,
		emailAndPassword: {
			enabled: true,
			autoSignIn: true,
			// Accounts are created by admins (admin.createUser), never publicly.
			disableSignUp: true,
			minPasswordLength: 10,
		},
		socialProviders: {
			google: {
				clientId: process.env.GOOGLE_CLIENT_ID!,
				clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
				// Google may only sign in users an admin has already created.
				disableImplicitSignUp: true,
			},
		},
		user: {
			additionalFields: {
				// Set by an admin (server-side only) to force a password change at
				// next sign-in; cleared by the change-password server fn.
				mustChangePassword: {
					type: 'boolean',
					defaultValue: false,
					input: false,
				},
			},
		},
		advanced: {
			ipAddress: {
				// Rate limiting keys on the client IP; with no IP it falls back to ONE
				// shared bucket, which would cap sign-ins for everyone combined.
				// Cloudflare always sets `cf-connecting-ip` (clients can't spoof it),
				// so it goes first; `x-forwarded-for` covers local dev.
				ipAddressHeaders: ['cf-connecting-ip', 'x-forwarded-for'],
			},
		},
		// getAuth() is built per request on Workers, so in-memory counters would
		// never accumulate. Persist them in the auth DB instead.
		rateLimit: {
			enabled: true,
			storage: 'database',
			customRules: {
				'/sign-in/email': { window: 60, max: 5 },
			},
		},
		plugins: [
			twoFactor(),
			oneTap(),
			organization(),
			adminPlugin({
				adminUserIds,
				ac,
				roles,
				defaultRole: 'user',
				adminRoles: ['admin'],
			}),
			...customPlugins,
			// Must stay last: plugins with `hooks.after` running after the cookie
			// integration set cookies that never reach the framework cookie store.
			tanstackStartCookies(),
		],
	});
}

export default createAuth;
