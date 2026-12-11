import axios, { AxiosError } from 'axios';
import { config } from '../config';

/**
 * Minimal Paystack REST client. Replaces the unmaintained `paystack` npm package, which
 * depends on the deprecated `request` library and its vulnerable transitive dependencies.
 * Responses keep Paystack's own shape: { status, message, data }.
 */
export interface PaystackResponse<T = any> {
  status: boolean;
  message: string;
  data: T;
}

const client = axios.create({ baseURL: 'https://api.paystack.co', timeout: 15000 });

async function call<T>(method: 'get' | 'post', url: string, body?: unknown): Promise<PaystackResponse<T>> {
  try {
    const res = await client.request<PaystackResponse<T>>({
      method,
      url,
      data: body,
      headers: { Authorization: `Bearer ${config.paystack.secretKey}`, 'Content-Type': 'application/json' },
    });
    return res.data;
  } catch (err) {
    const e = err as AxiosError<PaystackResponse<T>>;
    if (e.response?.data && typeof e.response.data === 'object') return e.response.data;
    throw err;
  }
}

export const paystack = {
  transaction: {
    initialize: (body: Record<string, unknown>) => call<any>('post', '/transaction/initialize', body),
    verify: (reference: string) => call<any>('get', `/transaction/verify/${encodeURIComponent(reference)}`),
  },
  subscription: {
    /** Stops future charges. Paystack needs the subscription code and its email token. */
    disable: (code: string, token: string) => call<any>('post', '/subscription/disable', { code, token }),
  },
};
