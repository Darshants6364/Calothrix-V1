import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined') {
  const win = window as Window & { gm_authFailure?: () => void };
  const prevAuthFailure = win.gm_authFailure;
  win.gm_authFailure = () => {
    try {
      prevAuthFailure?.();
    } catch {
      // ignore pre-existing handler error
    }
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  };
  const origError = console.error;
  console.error = (...args: unknown[]) => {
    origError.apply(console, args);
    const msg = args.map((a) => String(a)).join(' ');
    if (
      msg.includes('OverQuotaMapError') ||
      msg.includes('QuotaExceededError') ||
      msg.includes('RefererNotAllowedMapError') ||
      msg.includes('ApiNotActivatedMapError') ||
      msg.includes('ApiProjectMapError') ||
      msg.includes('InvalidKeyMapError') ||
      msg.includes('BillingNotEnabledMapError')
    ) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded', { detail: msg }));
    }
  };
}

createRoot(document.getElementById('root')!).render(<App />);
