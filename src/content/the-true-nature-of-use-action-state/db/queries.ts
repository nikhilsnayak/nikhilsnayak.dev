import { getDBConnection } from '.';
import type { Todo } from '../types';

export async function getTodos(): Promise<Todo[]> {
  const db = await getDBConnection();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('todos', 'readonly');
    const store = transaction.objectStore('todos');
    const request = store.getAll();

    request.onsuccess = () => resolve(request.result as Todo[]);
    request.onerror = () => reject(new Error('Failed to retrieve todos', { cause: request.error }));
  });
}
