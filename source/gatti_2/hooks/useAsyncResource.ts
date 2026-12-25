import { useEffect, useState } from 'react';

export function useAsyncResource<T>(loader: () => Promise<T>, fallback: T) {
  const [data, setData] = useState<T>(fallback);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    loader()
      .then((nextData) => {
        if (mounted) setData(nextData);
      })
      .catch(() => {
        if (mounted) setData(fallback);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [fallback, loader]);

  return { data, loading };
}
