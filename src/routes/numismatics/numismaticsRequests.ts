export type RequestResult<T> = { ok: true; data: T } | { ok: false; error: string };

const SESSION_EXPIRED = 'Your session has expired. Sign in again in another tab, then retry.';

async function errorMessage(response: Response): Promise<string> {
	// nginx answers an oversize request with an HTML page
	if (response.status === 413) return 'Image is too large';
	const text = await response.text();
	try {
		const { message } = JSON.parse(text);
		if (typeof message === 'string') return message;
	} catch {
		// not JSON: fall through to the raw text
	}
	return text || `Request failed with status ${response.status}`;
}

/** `data` is undefined for a 204 */
export async function numismaticsRequest<T = undefined>(
	url: string,
	method: 'POST' | 'PATCH' | 'PUT' | 'DELETE',
	body?: Record<string, unknown> | FormData
): Promise<RequestResult<T>> {
	const init: RequestInit = { method };
	if (body instanceof FormData) {
		// the browser sets the multipart Content-Type and its boundary
		init.body = body;
	} else if (body) {
		init.headers = { 'Content-Type': 'application/json' };
		init.body = JSON.stringify(body);
	}

	try {
		const response = await fetch(url, init);
		// an expired session redirects to /signin, which fetch follows to a 200
		if (response.redirected) return { ok: false, error: SESSION_EXPIRED };
		if (!response.ok) return { ok: false, error: await errorMessage(response) };
		const data = response.status === 204 ? undefined : await response.json();
		return { ok: true, data: data as T };
	} catch (error) {
		return { ok: false, error: error instanceof Error ? error.message : 'Request failed' };
	}
}
