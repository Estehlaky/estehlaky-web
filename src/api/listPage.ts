import { request } from './client';

type ListPage<T> = { items: T[]; page: number; pageSize: number; hasMore: boolean };

// Keep short page reads shared across route transitions and Strict Mode remounts.
// Each page has its own key and the API transport still aborts on sign-out.
export async function getPage<T>(path: string, page: number, normalize?: (row: T) => T) {
  const data = await request<ListPage<T>>(path + '/page?page=' + page + '&pageSize=50');
  return normalize ? { ...data, items: data.items.map(normalize) } : data;
}
