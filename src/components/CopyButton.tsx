import { useState } from 'react';

export default function CopyButton({
  text,
  label,
  className = 'btn-ghost',
}: {
  text: string;
  label: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // 일부 인앱 브라우저는 clipboard API를 막는다.
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <button type="button" onClick={copy} className={className}>
      <span aria-live="polite">{copied ? '✓ 복사됨' : label}</span>
    </button>
  );
}
