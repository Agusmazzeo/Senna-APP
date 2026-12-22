import { useApiConfigStore } from '@store/apiConfigStore';

export class CatalogGqlError extends Error {
  constructor(
    public errors: ReadonlyArray<{ message: string; path?: ReadonlyArray<string> }>,
  ) {
    super(errors.map((e) => e.message).join('; '));
    this.name = 'CatalogGqlError';
  }
}

interface GqlResponse<T> {
  data?: T;
  errors?: Array<{ message: string; path?: string[] }>;
}

export async function catalogGql<T>(
  query: string,
  variables?: Record<string, unknown>,
): Promise<T> {
  const url = useApiConfigStore.getState().catalogApiUrl;

  if (__DEV__) {
    console.log(`[catalogGql] --> POST ${url}`);
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  });

  if (!res.ok) {
    throw new Error(`Catalog API HTTP ${res.status}: ${res.statusText}`);
  }

  const json: GqlResponse<T> = await res.json();

  if (json.errors && json.errors.length > 0) {
    throw new CatalogGqlError(json.errors);
  }

  if (!json.data) {
    throw new Error('Catalog API returned no data');
  }

  return json.data;
}
