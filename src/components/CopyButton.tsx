import { useEffect, useRef, useState } from 'react';
import { copyText } from '../lib/clipboard';

export default function CopyButton({
  text,
  label,
  className = 'btn-ghost',
}: {
  text: string;
  label: string;
  className?: string;
}) {
  const [feedback, setFeedback] = useState('');
  const timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timeout.current), []);

  async function copy() {
    const copied = await copyText(text);
    setFeedback(copied ? '✓ 복사됨' : '복사 실패');
    clearTimeout(timeout.current);
    timeout.current = setTimeout(() => setFeedback(''), 2000);
  }

  return (
    <button type="button" onClick={copy} className={className}>
      <span aria-live="polite">{feedback || label}</span>
    </button>
  );
}
