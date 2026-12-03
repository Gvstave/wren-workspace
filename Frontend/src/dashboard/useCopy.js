import { useState, useCallback } from 'react';

// const [copied, copy] = useCopy();  ->  copy('text')  ->  copied is true for ~1.5s
export default function useCopy(timeout = 1500) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const copy = useCallback(async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setError('');
      setTimeout(() => setCopied(false), timeout);
    } catch (copyError) {
      setError(copyError.message || 'Clipboard access is unavailable.');
    }
  }, [timeout]);

  return [copied, copy, error];
}
