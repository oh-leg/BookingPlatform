import { useCallback, useEffect, useRef, useState } from 'react';
import { toErrorMessage } from '../api';

export type AsyncStatus = 'idle' | 'loading' | 'success' | 'error';

export interface AsyncData<T> {
  data: T | null;
  status: AsyncStatus;
  error: string | null;
  /** Повторный запрос с теми же параметрами. */
  reload: () => void;
}

export interface AsyncOptions {
  /** Выключенный запрос не выполняется (например, пока нет токена или выбранной услуги). */
  enabled?: boolean;
}

interface AsyncResult<T> {
  /** Ключ запроса, к которому относится результат. */
  requestKey: string;
  data: T | null;
  error: string | null;
}

/**
 * Загрузка данных с отменой устаревшего запроса.
 *
 * `key` — строковое описание параметров запроса: при его изменении запрос
 * выполняется заново, а предыдущий отменяется через AbortController.
 * Функция загрузки читается через ref, поэтому её не нужно мемоизировать.
 *
 * Статус выводится из результата, а не выставляется в эффекте: пока результат
 * относится к другому ключу, это «загрузка». Так эффект не вызывает setState
 * синхронно при старте и не порождает каскадных рендеров.
 */
export function useAsyncData<T>(
  key: string,
  load: (signal: AbortSignal) => Promise<T>,
  options: AsyncOptions = {}
): AsyncData<T> {
  const enabled = options.enabled ?? true;
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<AsyncResult<T> | null>(null);
  const loadRef = useRef(load);

  useEffect(() => {
    loadRef.current = load;
  });

  const requestKey = `${key}#${version}`;

  useEffect(() => {
    if (!enabled) return;

    const controller = new AbortController();

    loadRef
      .current(controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setResult({ requestKey, data, error: null });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        if (error instanceof DOMException && error.name === 'AbortError') return;
        setResult({ requestKey, data: null, error: toErrorMessage(error) });
      });

    return () => controller.abort();
  }, [requestKey, enabled]);

  const reload = useCallback(() => setVersion((value) => value + 1), []);

  if (!enabled) {
    return { data: null, status: 'idle', error: null, reload };
  }

  if (result === null || result.requestKey !== requestKey) {
    // Пока пришёл только старый результат — показываем его, но помечаем загрузку.
    return { data: result?.data ?? null, status: 'loading', error: null, reload };
  }

  if (result.error !== null) {
    return { data: null, status: 'error', error: result.error, reload };
  }

  return { data: result.data, status: 'success', error: null, reload };
}
