import { randomUUID } from 'node:crypto';

import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import app from '../../src/app.js';
import { prisma } from '../../src/lib/prisma.js';

const hasTestDb = Boolean(process.env.TEST_DATABASE_URL);
const describeIfDb = hasTestDb ? describe : describe.skip;

const modelLine = {
  provider: 'openai',
  modelId: 'gpt-6.2-sol',
  requestsPerMonth: 50_000,
  inputTokensPerRequest: 1_200,
  outputTokensPerRequest: 300,
  taskType: 'summarization',
  qualityRequirement: 'balanced',
  repeatedPrefixShare: 0.4,
  batchEligibleShare: 0.2,
};

/** @type {string[]} */
const createdPublicIds = [];
/** @type {string[]} */
const createdEmails = [];

describeIfDb('reports + leads persistence (PostgreSQL integration)', () => {
  beforeAll(async () => {
    const count = await prisma.priceVersion.count({ where: { isActive: true } });
    if (count === 0) {
      throw new Error(
        'No active price versions. Run `npm run db:seed` against TEST_DATABASE_URL before integration tests.',
      );
    }
  });

  afterAll(async () => {
    if (createdEmails.length > 0) {
      await prisma.lead.deleteMany({ where: { email: { in: createdEmails } } });
    }
    if (createdPublicIds.length > 0) {
      await prisma.report.deleteMany({ where: { publicId: { in: createdPublicIds } } });
    }
    await prisma.$disconnect();
  });

  it('creates a report, persists workload lines, and returns the same privacy-safe snapshot on read', async () => {
    const create = await request(app)
      .post('/api/reports')
      .send({ intakeSource: 'manual', workloadLines: [modelLine] });

    expect(create.status).toBe(201);
    expect(create.body.publicId).toMatch(/^[A-Za-z0-9_-]{16,32}$/);
    createdPublicIds.push(create.body.publicId);

    expect(create.body.report.baselineMonthlyCost).toBeGreaterThan(0);
    expect(create.body.report.meterlineDiscountPercent).toBe(20);
    expect(create.body.report.disclaimer).toContain('not guarantees');

    const stored = await prisma.report.findUnique({
      where: { publicId: create.body.publicId },
      include: { workloadLines: true },
    });
    expect(stored).toBeTruthy();
    expect(stored.workloadLines).toHaveLength(1);
    expect(stored.workloadLines[0].modelId).toBe('gpt-6.2-sol');

    const read = await request(app).get(`/api/reports/${create.body.publicId}`);
    expect(read.status).toBe(200);
    expect(read.body.report.baselineMonthlyCost).toBe(
      create.body.report.baselineMonthlyCost,
    );
    expect(read.body.report.publicId).toBe(create.body.publicId);
    expect(read.body.report.id).toBeUndefined();
    expect(read.body.report.resultsSnapshot).toBeUndefined();
    expect(read.body.report.pricingSnapshot).toBeUndefined();
  });

  it('deduplicates leads per email/report and never exposes them on the public report', async () => {
    const email = `integration-${randomUUID()}@example.com`;
    createdEmails.push(email);

    const report = await request(app)
      .post('/api/reports')
      .send({ intakeSource: 'manual', workloadLines: [modelLine] });
    expect(report.status).toBe(201);
    createdPublicIds.push(report.body.publicId);

    const first = await request(app).post('/api/leads').send({
      email,
      company: 'Integration Co',
      reportPublicId: report.body.publicId,
      source: 'dashboard',
    });
    expect(first.status).toBe(201);

    const second = await request(app).post('/api/leads').send({
      email,
      role: 'Engineering lead',
      reportPublicId: report.body.publicId,
      source: 'dashboard',
    });
    expect(second.status).toBe(201);

    const leads = await prisma.lead.findMany({ where: { email } });
    expect(leads).toHaveLength(1);
    expect(leads[0].company).toBe('Integration Co');
    expect(leads[0].role).toBe('Engineering lead');

    const publicRead = await request(app).get(`/api/reports/${report.body.publicId}`);
    const serialized = JSON.stringify(publicRead.body);
    expect(serialized).not.toContain(email);
    expect(serialized).not.toContain('Integration Co');
    expect(serialized).not.toContain('Engineering lead');
  });

  it('exposes the pricing catalogue with dated sources', async () => {
    const res = await request(app).get('/api/pricing');

    expect(res.status).toBe(200);
    expect(res.body.models.length).toBeGreaterThanOrEqual(15);
    expect(res.body.dateChecked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(res.body.models[0].sourceUrl).toMatch(/^https:\/\//);
    expect(res.body.meterlineDiscountPercent).toBe(20);
  });
});
