function sanitizeLogMessage(message: string): string {
  return message
    .slice(0, 300)
    .replace(/\bauthorization\b\s*[:=]\s*(?:bearer\s+)?[^\s,;]+/gi, 'authorization=[redacted]')
    .replace(/\b(password|passwd|secret|token|api[_-]?key)\b\s*[:=]\s*[^\s,;]+/gi, '$1=[redacted]')
    .replace(/(postgres(?:ql)?:\/\/[^:\s/]+:)[^@\s/]+@/gi, '$1[redacted]@');
}

/**
 * Server-side error logging that avoids dumping full error objects (which may
 * include request details, credentials or driver metadata) into logs.
 */
export function logServerError(context: string, error: unknown): void {
  if (error && typeof error === 'object') {
    const record = error as {
      name?: unknown;
      code?: unknown;
      status?: unknown;
      message?: unknown;
    };
    const safe = {
      name: typeof record.name === 'string' ? record.name : 'Error',
      ...(typeof record.code === 'string' || typeof record.code === 'number'
        ? { code: record.code }
        : {}),
      ...(typeof record.status === 'number' ? { status: record.status } : {}),
      ...(typeof record.message === 'string'
        ? { message: sanitizeLogMessage(record.message) }
        : {}),
    };
    console.error(context, safe);
    return;
  }
  console.error(context, typeof error === 'string' ? sanitizeLogMessage(error) : typeof error);
}
