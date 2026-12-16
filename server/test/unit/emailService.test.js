import { describe, expect, it, vi } from 'vitest';

import { sendLeadNotification } from '../../src/services/emailService.js';

/**
 * Synthetic, runtime-generated marker. No credential literal exists in source.
 * The value is only used to assert header plumbing with a mocked fetch.
 */
const syntheticKey = `synthetic-${crypto.randomUUID()}`;

function okResponse() {
  return { ok: true, status: 200 };
}

describe('sendLeadNotification (Resend REST, best effort)', () => {
  it('skips cleanly when Resend is not configured', async () => {
    const fetchImpl = vi.fn();
    const result = await sendLeadNotification(
      { email: 'buyer@example.com' },
      { fetchImpl, apiKey: '', to: '', from: 'TokenPilot <onboarding@resend.dev>' },
    );

    expect(result).toEqual({ sent: false, reason: 'not_configured' });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('posts an internal notification with the lead fields and bearer key', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(okResponse());

    const result = await sendLeadNotification(
      {
        email: 'buyer@example.com',
        company: 'Example Co',
        role: 'CTO',
        monthlySpendBand: '2000_10000',
        reportPublicId: 'abc123def456ghi789jkl0',
      },
      {
        fetchImpl,
        apiKey: syntheticKey,
        from: 'TokenPilot <onboarding@resend.dev>',
        to: 'sales@example.com',
      },
    );

    expect(result.sent).toBe(true);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, options] = fetchImpl.mock.calls[0];
    expect(url).toBe('https://api.resend.com/emails');
    expect(options.method).toBe('POST');
    expect(options.headers.authorization).toBe(`Bearer ${syntheticKey}`);
    const body = JSON.parse(options.body);
    expect(body.to).toEqual(['sales@example.com']);
    expect(body.text).toContain('buyer@example.com');
    expect(body.text).toContain('Example Co');
    expect(body.text).toContain('2000_10000');
  });

  it('returns sent:false on a Resend error instead of failing lead capture', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: false, status: 500 });

    const result = await sendLeadNotification(
      { email: 'buyer@example.com' },
      {
        fetchImpl,
        apiKey: syntheticKey,
        to: 'sales@example.com',
        from: 'TokenPilot <onboarding@resend.dev>',
      },
    );

    expect(result).toEqual({ sent: false, reason: 'resend_500' });
  });

  it('returns sent:false on network/abort failure', async () => {
    const fetchImpl = vi
      .fn()
      .mockRejectedValue(Object.assign(new Error('aborted'), { name: 'AbortError' }));

    const result = await sendLeadNotification(
      { email: 'buyer@example.com' },
      {
        fetchImpl,
        apiKey: syntheticKey,
        to: 'sales@example.com',
        from: 'TokenPilot <onboarding@resend.dev>',
      },
    );

    expect(result).toEqual({ sent: false, reason: 'network' });
  });
});
