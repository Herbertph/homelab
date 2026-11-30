// Small JSON fetch helper shared by the client hooks (useTasks, useBills).

export type RequestResult<T> =
  | { ok: true; data: T }
  | { ok: false; errors: Record<string, string>; status: number }

export async function requestJson<T>(
  url: string,
  method: string,
  body?: unknown,
  fallbackError = 'Não foi possível concluir a ação.',
): Promise<RequestResult<T>> {
  let response: Response
  try {
    response = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: 'no-store',
    })
  } catch {
    return { ok: false, errors: { form: 'Sem conexão com o servidor.' }, status: 0 }
  }

  const payload = response.status === 204 ? null : await response.json().catch(() => null)

  if (!response.ok) {
    const errors =
      payload && typeof payload === 'object' && 'errors' in payload
        ? ((payload as { errors: Record<string, string> }).errors ?? {})
        : {}
    return { ok: false, errors: { form: fallbackError, ...errors }, status: response.status }
  }

  return { ok: true, data: payload as T }
}
