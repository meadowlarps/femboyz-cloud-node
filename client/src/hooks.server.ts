import type { Handle } from '@sveltejs/kit'
import { env } from '$env/dynamic/private'

// Webmail embeds /account (and /login when its session has to be renewed) in its settings.
// /signup is never framed. ACCOUNT_FRAME_ANCESTORS is a space-separated list of origins.
const FRAME_POLICY: Record<string, 'webmail' | 'none'> = {
	'/account': 'webmail',
	'/login': 'webmail',
	'/signup': 'none'
}

const NO_STORE_PATHS = new Set(['/account', '/login', '/signup', '/admin'])

export const handle: Handle = async ({ event, resolve }) => {
	const response = await resolve(event)
	const { pathname } = event.url
	const policy = FRAME_POLICY[pathname]
	if (policy && !response.headers.has('content-security-policy')) {
		const ancestors = policy === 'webmail' ? `'self' ${env.ACCOUNT_FRAME_ANCESTORS ?? 'https://mail.femboyz.cloud'}` : "'none'"
		response.headers.set('Content-Security-Policy', `frame-ancestors ${ancestors}`)
	}

	if (!response.headers.has('cache-control')) {
		if (NO_STORE_PATHS.has(pathname)) {
			response.headers.set('Cache-Control', 'no-store')
		} else if (response.headers.get('content-type')?.includes('text/html')) {
			// Revalidate HTML so deploys never leave browsers pointing at pruned /_app/immutable chunks,
			// while still allowing browser bfcache on back/forward navigation.
			response.headers.set('Cache-Control', 'no-cache')
		}
	}

	return response
}
