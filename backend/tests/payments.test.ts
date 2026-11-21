import { describe, it, expect, vi, beforeEach } from 'vitest';
import crypto from 'crypto';
import express from 'express';
import request from 'supertest';

vi.hoisted(() => { process.env.PAYSTACK_SECRET_KEY = 'sk_test_unit_secret'; });

vi.mock('../src/services/payment.service', async (orig) => {
  const actual: any = await orig();
  return { ...actual, handleWebhook: vi.fn().mockResolvedValue(undefined) };
});
vi.mock('../src/config/database', () => ({ pool: {}, query: vi.fn(), transaction: vi.fn() }));

import * as paymentService from '../src/services/payment.service';
import { paystackWebhook } from '../src/controllers/payment.controller';

function app() {
  const a = express();
  a.use(express.json({ verify: (req: any, _res, buf) => { req.rawBody = buf; } }));
  a.post('/webhook', paystackWebhook);
  return a;
}
const sign = (body: string) => crypto.createHmac('sha512', 'sk_test_unit_secret').update(body).digest('hex');

describe('Paystack webhook signature', () => {
  beforeEach(() => vi.mocked(paymentService.handleWebhook).mockClear());

  it('accepts a correctly signed body', async () => {
    const body = JSON.stringify({ event: 'charge.success', data: { reference: 'ECO-1' } });
    const res = await request(app()).post('/webhook').set('Content-Type', 'application/json').set('x-paystack-signature', sign(body)).send(body);
    expect(res.status).toBe(200);
    expect(paymentService.handleWebhook).toHaveBeenCalledTimes(1);
  });

  it('rejects a missing or wrong signature', async () => {
    const body = JSON.stringify({ event: 'charge.success', data: { reference: 'ECO-1' } });
    const a = app();
    expect((await request(a).post('/webhook').set('Content-Type', 'application/json').send(body)).status).toBe(401);
    expect((await request(a).post('/webhook').set('Content-Type', 'application/json').set('x-paystack-signature', 'deadbeef').send(body)).status).toBe(401);
    expect(paymentService.handleWebhook).not.toHaveBeenCalled();
  });

  it('rejects a body altered after signing', async () => {
    const body = JSON.stringify({ event: 'charge.success', data: { reference: 'ECO-1' } });
    const tampered = body.replace('ECO-1', 'ECO-2');
    const res = await request(app()).post('/webhook').set('Content-Type', 'application/json').set('x-paystack-signature', sign(body)).send(tampered);
    expect(res.status).toBe(401);
  });
});

describe('payment amount checks', () => {
  const { paymentStatusFromPaystack } = paymentService;
  it('success only when status, amount and currency match', () => {
    expect(paymentStatusFromPaystack({ status: 'success', amount: 49900, currency: 'ZAR' }, { amount: '499.00', currency: 'ZAR' })).toBe('success');
  });
  it('flags an underpayment', () => {
    expect(paymentStatusFromPaystack({ status: 'success', amount: 100, currency: 'ZAR' }, { amount: '499.00', currency: 'ZAR' })).toBe('amount_mismatch');
  });
  it('flags a currency mismatch', () => {
    expect(paymentStatusFromPaystack({ status: 'success', amount: 49900, currency: 'NGN' }, { amount: 499, currency: 'ZAR' })).toBe('amount_mismatch');
  });
  it('failed charges stay failed', () => {
    expect(paymentStatusFromPaystack({ status: 'failed', amount: 49900, currency: 'ZAR' }, { amount: 499, currency: 'ZAR' })).toBe('failed');
  });
});
