import { useEffect, useState } from 'react';
import { signedUrl } from '../lib/files';

/** Short-lived URL for a private file; refreshes when bucket/path change. */
export function useSignedUrl(bucket, path, seconds = 600) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    let alive = true;
    setUrl(null);
    if (path) signedUrl(bucket, path, seconds).then((u) => alive && setUrl(u));
    return () => {
      alive = false;
    };
  }, [bucket, path, seconds]);
  return url;
}
