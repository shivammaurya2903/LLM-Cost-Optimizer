import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { Resvg } from '@resvg/resvg-js';
import React from 'react';
import satori from 'satori';

import { toFiniteNumber } from '@tokenpilot/shared';

import { logger } from '../lib/logger.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const FONT_DIR = path.resolve(here, '../../assets/fonts');

const WIDTH = 1200;
const HEIGHT = 630;
const CACHE_TTL_MS = 60 * 60 * 1000;
const CACHE_MAX = 100;

/** @type {{ regular: Buffer, bold: Buffer } | null} */
let fonts = null;

/** @type {Map<string, { png: Buffer, expiresAt: number }>} */
const cache = new Map();

/**
 * @param {number|string|null|undefined} value
 * @returns {string}
 */
function usd(value) {
  const amount = toFiniteNumber(value, 0);
  return `$${Math.round(amount).toLocaleString('en-US')}`;
}

/**
 * @param {number|string|null|undefined} value
 * @returns {string}
 */
function percent(value) {
  return `${toFiniteNumber(value, 0).toFixed(1)}%`;
}

function loadFonts() {
  if (!fonts) {
    fonts = {
      regular: readFileSync(path.join(FONT_DIR, 'inter-latin-400-normal.woff')),
      bold: readFileSync(path.join(FONT_DIR, 'inter-latin-700-normal.woff')),
    };
  }
  return fonts;
}

/**
 * Copies a Buffer into a plain ArrayBuffer (shared buffers are not accepted by
 * Satori's font loader).
 * @param {Buffer} buffer
 * @returns {ArrayBuffer}
 */
function toArrayBuffer(buffer) {
  const copy = new Uint8Array(buffer.byteLength);
  copy.set(buffer);
  return copy.buffer;
}

/**
 * @param {string} text
 * @param {import('react').CSSProperties} [style]
 */
function text(text, style = {}) {
  return React.createElement('div', { style: { display: 'flex', ...style } }, text);
}

/**
 * Builds the 1200×630 OG card from a sanitized public report.
 * @param {Record<string, any>} report
 */
function buildCard(report) {
  const h = React.createElement;
  const level = report.thresholds?.level;
  const meterlinePercent = toFiniteNumber(report.meterlineDiscountPercent ?? 20, 0);
  const headline =
    level === 'limited' ? 'Limited optimization opportunity' : 'Estimated savings opportunity';

  return h(
    'div',
    {
      style: {
        width: `${WIDTH}px`,
        height: `${HEIGHT}px`,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '56px 64px',
        backgroundColor: '#070b14',
        color: '#e2e8f0',
        fontFamily: 'Inter',
        backgroundImage:
          'radial-gradient(circle at 20% 0%, rgba(45,212,191,0.16), transparent 45%)',
      },
    },
    // Header
    h(
      'div',
      {
        style: {
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        },
      },
      h(
        'div',
        { style: { display: 'flex', alignItems: 'center', gap: '14px' } },
        h('div', {
          style: {
            width: '14px',
            height: '14px',
            backgroundColor: '#2dd4bf',
            borderRadius: '3px',
          },
        }),
        text('TokenPilot', { fontWeight: 700, fontSize: '26px', color: '#f8fafc' }),
      ),
      text('PUBLIC LLM COST REPORT', {
        fontSize: '15px',
        letterSpacing: '3px',
        color: '#94a3b8',
      }),
    ),
    // Headline + numbers
    h(
      'div',
      { style: { display: 'flex', flexDirection: 'column', gap: '6px' } },
      text(headline, { fontSize: '24px', color: '#94a3b8' }),
      text(`${usd(report.monthlySavings)} / month`, {
        fontSize: '96px',
        fontWeight: 700,
        color: '#5eead4',
        lineHeight: 1.05,
      }),
      text(
        `${percent(report.savingsPercentage)} estimated savings · ${usd(
          report.annualSavings,
        )} annualized`,
        { fontSize: '26px', color: '#cbd5e1' },
      ),
    ),
    // Stat row
    h(
      'div',
      { style: { display: 'flex', gap: '16px' } },
      ...[
        ['Current monthly', usd(report.baselineMonthlyCost)],
        ['Estimated optimized', usd(report.optimizedMonthlyCost)],
        ['Prices checked', report.pricingCheckedAt || '—'],
      ].map(([label, value]) =>
        h(
          'div',
          {
            key: label,
            style: {
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
              flex: 1,
              padding: '18px 20px',
              border: '1px solid rgba(255,255,255,0.09)',
              borderRadius: '14px',
              backgroundColor: 'rgba(11,18,32,0.85)',
            },
          },
          text(label, { fontSize: '16px', color: '#94a3b8' }),
          text(value, { fontSize: '30px', fontWeight: 700, color: '#f8fafc' }),
        ),
      ),
    ),
    // Footer
    h(
      'div',
      {
        style: {
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderTop: '1px solid rgba(255,255,255,0.08)',
          paddingTop: '18px',
        },
      },
      text(
        meterlinePercent > 0
          ? `Includes the ${meterlinePercent}% Meterline committed-capacity assignment assumption. Estimates, not guarantees.`
          : 'Meterline committed-capacity scenario disabled. Estimates, not guarantees.',
        { fontSize: '15px', color: '#64748b' },
      ),
      text('Estimates, not guarantees', { fontSize: '15px', color: '#64748b' }),
    ),
  );
}

/**
 * Renders the dynamic PNG. Throws on renderer failure so the caller can fall
 * back to a static image.
 * @param {Record<string, any>} report
 * @returns {Promise<Buffer>}
 */
async function renderDynamicPng(report) {
  const loaded = loadFonts();
  const svg = await satori(buildCard(report), {
    width: WIDTH,
    height: HEIGHT,
    fonts: [
      {
        name: 'Inter',
        data: toArrayBuffer(loaded.regular),
        weight: 400,
        style: 'normal',
      },
      {
        name: 'Inter',
        data: toArrayBuffer(loaded.bold),
        weight: 700,
        style: 'normal',
      },
    ],
  });

  const png = new Resvg(svg, {
    fitTo: { mode: 'width', value: WIDTH },
  })
    .render()
    .asPng();

  return Buffer.from(png);
}

/**
 * Static, text-free branded fallback (no font required).
 * @returns {Buffer}
 */
export function renderFallbackPng() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
    <rect width="1200" height="630" fill="#070b14"/>
    <path d="M 548 176 L 640 320 L 456 320 Z" fill="none" stroke="#2dd4bf" stroke-width="12" stroke-linejoin="round"/>
    <rect x="0" y="600" width="1200" height="30" fill="#0e1728"/>
    <rect x="64" y="176" width="220" height="18" rx="9" fill="#1a2740"/>
    <rect x="64" y="214" width="150" height="18" rx="9" fill="#1a2740"/>
  </svg>`;

  const png = new Resvg(svg, { fitTo: { mode: 'width', value: WIDTH } })
    .render()
    .asPng();
  return Buffer.from(png);
}

/**
 * Returns a cached 1200×630 PNG for a sanitized public report.
 * @param {Record<string, any>} report
 * @returns {Promise<Buffer>}
 */
export async function renderOgImage(report) {
  const key = `${report.publicId}:${report.pricingCheckedAt ?? 'na'}`;
  const now = Date.now();
  const cached = cache.get(key);
  if (cached && cached.expiresAt > now) {
    // Refresh LRU position.
    cache.delete(key);
    cache.set(key, cached);
    return cached.png;
  }

  /** @type {Buffer} */
  let png;
  try {
    png = await renderDynamicPng(report);
  } catch (error) {
    logger.warn('og_image_render_failed', {
      requestId: undefined,
      message: error instanceof Error ? error.message : String(error),
    });
    png = renderFallbackPng();
  }

  if (cache.size >= CACHE_MAX) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, { png, expiresAt: now + CACHE_TTL_MS });
  return png;
}

/** Test hook: clears the in-process image cache. */
export function clearOgImageCache() {
  cache.clear();
}
