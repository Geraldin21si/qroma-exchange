import { defineSecret } from 'firebase-functions/params'

/*
 * Credenciales de la aplicación registrada en Microsoft Entra ID.
 * Se comparten entre el envío de correos y la sincronización con
 * SharePoint, por lo que la misma app necesita los permisos:
 *   - Mail.Send            (correos)
 *   - Sites.Selected       (SharePoint, con rol "manage" sobre el sitio)
 */
export const MICROSOFT_TENANT_ID = defineSecret('MICROSOFT_TENANT_ID')
export const MICROSOFT_CLIENT_ID = defineSecret('MICROSOFT_CLIENT_ID')
export const MICROSOFT_CLIENT_SECRET = defineSecret('MICROSOFT_CLIENT_SECRET')

export const GRAPH_BASE_URL = 'https://graph.microsoft.com/v1.0'

let cachedToken: { value: string, expiresAt: number } | null = null

export async function getGraphToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) {
    return cachedToken.value
  }

  const tenantId = MICROSOFT_TENANT_ID.value()
  const clientId = MICROSOFT_CLIENT_ID.value()
  const clientSecret = MICROSOFT_CLIENT_SECRET.value()

  if (!tenantId || !clientId || !clientSecret) {
    throw new Error('Faltan los secretos de Microsoft Graph')
  }

  const body = new URLSearchParams()
  body.set('client_id', clientId)
  body.set('client_secret', clientSecret)
  body.set('scope', 'https://graph.microsoft.com/.default')
  body.set('grant_type', 'client_credentials')

  const response = await fetch(
    `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    },
  )

  if (!response.ok) {
    throw new Error(`Error de autenticación Microsoft Graph: ${response.status}`)
  }

  const data = await response.json() as {
    access_token?: string
    expires_in?: number
  }

  if (!data.access_token) {
    throw new Error('Microsoft Graph no devolvió un access_token')
  }

  cachedToken = {
    value: data.access_token,
    expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
  }

  return data.access_token
}

export class GraphError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message)
  }
}

function sleep(milliseconds: number) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

/*
 * Llamada a Microsoft Graph con reintentos ante limitación (429) o
 * errores transitorios (5xx). Acepta rutas relativas a /v1.0 o URLs
 * absolutas (por ejemplo, las de una sesión de carga).
 */
export async function graphFetch(
  pathOrUrl: string,
  init: RequestInit & { authenticate?: boolean } = {},
): Promise<Response> {
  const url = pathOrUrl.startsWith('https://')
    ? pathOrUrl
    : `${GRAPH_BASE_URL}${pathOrUrl}`

  const { authenticate = true, ...requestInit } = init
  const maxAttempts = 5

  for (let attempt = 1; ; attempt++) {
    const headers = new Headers(requestInit.headers)

    if (authenticate) {
      headers.set('Authorization', `Bearer ${await getGraphToken()}`)
    }

    const response = await fetch(url, { ...requestInit, headers })

    const retryable = response.status === 429 || response.status >= 500

    if (!retryable || attempt >= maxAttempts) {
      if (!response.ok) {
        const details = await response.text()
        throw new GraphError(
          response.status,
          `Microsoft Graph respondió ${response.status} en ${requestInit.method ?? 'GET'} ${url}: ${details.slice(0, 500)}`,
        )
      }

      return response
    }

    const retryAfterSeconds = Number(response.headers.get('Retry-After'))
    const waitMilliseconds = Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0
      ? retryAfterSeconds * 1000
      : 1000 * 2 ** attempt

    await sleep(Math.min(waitMilliseconds, 30_000))
  }
}

export async function graphJson<T>(
  pathOrUrl: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers)

  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const response = await graphFetch(pathOrUrl, { ...init, headers })

  if (response.status === 204) {
    return undefined as T
  }

  return await response.json() as T
}
