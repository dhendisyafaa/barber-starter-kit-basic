export class ApiResponseError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiResponseError';
  }
}

export async function fetchApiData<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  let body: { data?: T; error?: { message?: string } } | null = null;
  try {
    body = await response.json() as { data?: T; error?: { message?: string } };
  } catch {
    throw new ApiResponseError('The server response is not valid JSON.', response.status);
  }

  if (!response.ok) {
    throw new ApiResponseError(
      body?.error?.message || `Request failed (${response.status}).`,
      response.status,
    );
  }
  if (!body || !Object.hasOwn(body, 'data')) {
    throw new ApiResponseError('The server response contains no data.', response.status);
  }
  return body.data as T;
}

export const publicQueryKeys = {
  services: ['public', 'services'] as const,
  servicePages: ['public', 'services', 'pages'] as const,
  branches: ['public', 'branches'] as const,
  paymentOptions: ['public', 'payment-options'] as const,
  barbers: (branchId: string) => ['public', 'barbers', { branchId }] as const,
  siteSettings: ['public', 'site-settings'] as const,
  availability: (branchId: string, barberId: string, date: string, duration: number) =>
    ['public', 'availability', { branchId, barberId, date, duration }] as const,
};
