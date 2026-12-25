import { registerPlugin } from '@capacitor/core';

export interface StartAuthSessionOptions {
  url: string;
  callbackScheme?: string;
  /**
   * When false (default), iOS ASWebAuthenticationSession shares Safari's
   * existing signed-in Google session so users see their saved accounts
   * automatically without re-entering credentials.
   */
  prefersEphemeralWebBrowserSession?: boolean;
}

export interface StartAuthSessionResult {
  canceled: boolean;
  url?: string;
}

export interface NativeOAuthPlugin {
  startAuthSession(options: StartAuthSessionOptions): Promise<StartAuthSessionResult>;
  cancelAuthSession(): Promise<void>;
}

export const NativeOAuth = registerPlugin<NativeOAuthPlugin>('NativeOAuth');
