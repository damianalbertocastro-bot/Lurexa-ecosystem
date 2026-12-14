export interface LurexaSecurityHeaderOptions {
  allowMicrophone?: boolean;
  allowGeminiLiveWs?: boolean;
  allowPaddle?: boolean;
  allowStripe?: boolean;
}

export interface NextHeaderItem {
  key: string;
  value: string;
}

export interface NextHeaderRule {
  source: string;
  headers: NextHeaderItem[];
}

export function buildLurexaSecurityHeaderList(options?: LurexaSecurityHeaderOptions): NextHeaderItem[];
export function createLurexaSecurityHeaders(options?: LurexaSecurityHeaderOptions): NextHeaderRule[];
