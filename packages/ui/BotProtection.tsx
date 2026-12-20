import { useEffect, useRef, useState } from 'react';
import { Turnstile } from './Turnstile';

type GrecaptchaEnterprise = {
  ready: (cb: () => void) => void;
  execute: (siteKey: string, options: { action: string }) => Promise<string>;
};

export interface BotProtectionProps {
  provider?: 'recaptcha_enterprise' | 'turnstile_legacy' | 'local_disabled';
  siteKey?: string;
  action: string;
  inputName?: string;
}

/**
 * Renders Google Cloud reCAPTCHA Enterprise when configured, or falls back to
 * legacy Cloudflare Turnstile during staged migration.
 */
export function BotProtection({
  provider = 'recaptcha_enterprise',
  siteKey,
  action,
  inputName = 'turnstile',
}: BotProtectionProps) {
  const [token, setToken] = useState('');
  const [status, setStatus] = useState<'idle' | 'ready' | 'error'>('idle');
  const disposedRef = useRef(false);

  useEffect(() => {
    disposedRef.current = false;
    if (provider !== 'recaptcha_enterprise' || !siteKey) return;

    const executeCheck = () => {
      const enterprise = (window as unknown as { grecaptcha?: { enterprise?: GrecaptchaEnterprise } })
        .grecaptcha?.enterprise;
      if (!enterprise || disposedRef.current) return;
      enterprise.ready(async () => {
        try {
          const result = await enterprise.execute(siteKey, { action });
          if (!disposedRef.current) {
            setToken(result);
            setStatus('ready');
          }
        } catch {
          if (!disposedRef.current) {
            setToken('');
            setStatus('error');
          }
        }
      });
    };

    let script = document.querySelector<HTMLScriptElement>('script[data-proinspect-recaptcha]');
    if (!script) {
      script = document.createElement('script');
      script.src = `https://www.google.com/recaptcha/enterprise.js?render=${encodeURIComponent(siteKey)}`;
      script.async = true;
      script.dataset.proinspectRecaptcha = 'true';
      const nonce = document.querySelector<HTMLScriptElement>('script[nonce]')?.nonce;
      if (nonce) script.nonce = nonce;
      document.head.appendChild(script);
    }
    const onError = () => {
      if (!disposedRef.current) setStatus('error');
    };
    script.addEventListener('load', executeCheck);
    script.addEventListener('error', onError);
    executeCheck();

    return () => {
      disposedRef.current = true;
      script?.removeEventListener('load', executeCheck);
      script?.removeEventListener('error', onError);
    };
  }, [provider, siteKey, action]);

  if (provider === 'turnstile_legacy') {
    return <Turnstile siteKey={siteKey} action={action} />;
  }

  if (provider === 'local_disabled' || !siteKey) {
    return <input type="hidden" name={inputName} value="" />;
  }

  return (
    <div role="group" aria-label="Security verification">
      {status === 'error' && (
        <p role="alert">Security check unavailable. Refresh the page to retry.</p>
      )}
      <input type="hidden" name={inputName} value={token} />
      <input type="hidden" name="botProvider" value="recaptcha_enterprise" />
    </div>
  );
}
