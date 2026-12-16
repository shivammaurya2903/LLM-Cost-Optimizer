import request from 'supertest';
import { describe, expect, it } from 'vitest';

import app from '../../src/app.js';

describe('lead API boundary validation (no database needed)', () => {
  it('rejects an invalid email address', async () => {
    const res = await request(app).post('/api/leads').send({ email: 'not-an-email' });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(Array.isArray(res.body.error.details)).toBe(true);
  });

  it('rejects unknown spend bands', async () => {
    const res = await request(app)
      .post('/api/leads')
      .send({ email: 'buyer@example.com', monthlySpendBand: 'some_money' });

    expect(res.status).toBe(422);
  });

  it('rejects unknown fields and over-long optional fields', async () => {
    const unknown = await request(app)
      .post('/api/leads')
      .send({ email: 'buyer@example.com', phone: '+1-555-0100' });
    expect(unknown.status).toBe(422);

    const longCompany = await request(app)
      .post('/api/leads')
      .send({ email: 'buyer@example.com', company: 'x'.repeat(201) });
    expect(longCompany.status).toBe(422);
  });

  it('rejects a missing body with the shared envelope', async () => {
    const res = await request(app).post('/api/leads').send({});

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(res.body.error.requestId).toBeTruthy();
  });
});
