import { submitLead } from '../services/leadService.js';

/**
 * @param {import('express').Request} _req
 * @param {import('express').Response} res
 * @returns {Promise<void>}
 */
export async function postLead(_req, res) {
  const body = /** @type {any} */ (res.locals.validatedBody);
  const result = await submitLead(body);
  res.status(201).json(result);
}
