import { lazy as reactLazy } from 'react';
import { offline } from './connection.ts';

// React.lazy remembers a rejected import for the lifetime of the page. Do not
// start a new module fetch offline or permanently reject on a brief interruption.
async function connected() {
  while (offline()) {
    await new Promise<void>((resolve) => window.addEventListener('online', () => resolve(), { once: true }));
  }
}

export function isModuleFetchFailure(error: unknown): boolean {
  return error instanceof TypeError &&
    /dynamically imported module|module script|importing a module/i.test(error.message);
}

export async function loadPage<T>(load: () => Promise<T>): Promise<T> {
  if (offline()) await connected();
  try {
    return await load();
  } catch (error) {
    // Only retry a module fetch. Evaluation and application bugs must reach the boundary.
    if (!isModuleFetchFailure(error))
      throw error;
    await new Promise((resolve) => setTimeout(resolve, 600));
    await connected();
    return load();
  }
}

export const lazy: typeof reactLazy = (load) => reactLazy(() => loadPage(load));
