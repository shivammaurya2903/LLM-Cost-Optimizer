import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/repositories/reportRepository.js', () => ({
  findReportByPublicId: vi.fn(),
}));
vi.mock('../../src/repositories/leadRepository.js', () => ({
  upsertLead: vi.fn(),
}));
vi.mock('../../src/services/emailService.js', () => ({
  sendLeadNotification: vi.fn(),
}));

import { submitLead } from '../../src/services/leadService.js';
import { sendLeadNotification } from '../../src/services/emailService.js';
import { upsertLead } from '../../src/repositories/leadRepository.js';
import { findReportByPublicId } from '../../src/repositories/reportRepository.js';

describe('submitLead', () => {
  beforeEach(() => {
    vi.mocked(upsertLead).mockResolvedValue({ created: true, lead: {} });
    vi.mocked(sendLeadNotification).mockResolvedValue({ sent: true });
    vi.mocked(findReportByPublicId).mockResolvedValue(null);
  });

  it('accepts a lead with an unknown report id, without linking it', async () => {
    const result = await submitLead({
      email: 'buyer@example.com',
      source: 'dashboard',
      reportPublicId: 'unknownreportid123456',
    });

    expect(result).toEqual({ status: 'received' });
    expect(vi.mocked(upsertLead)).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'buyer@example.com', reportId: null }),
    );
    expect(vi.mocked(sendLeadNotification)).toHaveBeenCalledTimes(1);
  });

  it('links a known report by its internal id', async () => {
    vi.mocked(findReportByPublicId).mockResolvedValue(
      /** @type {any} */ ({ id: 42n }),
    );

    await submitLead({
      email: 'buyer@example.com',
      source: 'public_report',
      reportPublicId: 'abc123def456ghi789jkl0',
    });

    expect(vi.mocked(upsertLead)).toHaveBeenCalledWith(
      expect.objectContaining({ reportId: 42n }),
    );
  });

  it('treats a non-delivering email as non-fatal', async () => {
    vi.mocked(sendLeadNotification).mockResolvedValue({ sent: false, reason: 'resend_500' });

    await expect(
      submitLead({ email: 'buyer@example.com', source: 'landing' }),
    ).resolves.toEqual({ status: 'received' });
  });
});
