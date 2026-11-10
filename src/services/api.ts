// URL base para las peticiones REST de tu backend
const API_URL = (
  import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api'
).replace(/\/$/, '')

// Endpoint público de Rick and Morty GraphQL
const GRAPHQL_ENDPOINT = 'https://rickandmortyapi.com/graphql'

// Datos necesarios para iniciar sesión
export type LoginData = {
  email: string
  password: string
}

// Respuesta esperada del login
export type LoginResponse = {
  token: string
  user?: unknown
}

// Error personalizado para identificar errores de la API
export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

// Función general para hacer peticiones REST
async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,

    // Cabeceras básicas de la petición
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  })

  // Revisamos si la respuesta viene en JSON o como texto
  const contentType = response.headers.get('content-type') ?? ''
  const body = contentType.includes('application/json')
    ? await response.json()
    : await response.text()

  // Si la respuesta no fue exitosa, lanzamos un error
  if (!response.ok) {
    const message =
      typeof body === 'object' &&
      body !== null &&
      'message' in body
        ? String(body.message)
        : 'No se pudo completar la solicitud'

    throw new ApiError(message, response.status)
  }

  return body as T
}

// Ejecuta consultas contra la API GraphQL
export async function queryGraphQL<T>(
  query: string,
  variables: Record<string, unknown> = {},
): Promise<T> {
  // Obtenemos el token guardado en el navegador, si existe
  const token = localStorage.getItem('token')

  // Cabeceras básicas para la petición
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
  }

  // Agregamos el token solo si existe
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  // Enviamos la consulta GraphQL
  const response = await fetch(GRAPHQL_ENDPOINT, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      query,
      variables,
    }),
  })

  // Convertimos la respuesta a JSON
  const result = (await response.json()) as {
    data?: T
    errors?: Array<{ message?: string }>
  }

  // GraphQL puede devolver errores aunque la petición HTTP sea correcta
  if (!response.ok || result.errors?.length) {
    const message =
      result.errors
        ?.map((error) => error.message)
        .filter(Boolean)
        .join(', ') || 'Error en la consulta GraphQL'

    throw new ApiError(message, response.status)
  }

  // Devolvemos únicamente los datos de la consulta
  return result.data as T
}

// Inicia sesión usando el backend REST
export function login(data: LoginData) {
  return request<LoginResponse>('/login', {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

// Exportación agrupada de las funciones de la API
export const api = {
  request,
  login,
  queryGraphQL,
}