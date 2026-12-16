import { submitLead } from '../services/leadService.js';

/** @type {import('express').RequestHandler} */
export async function postLead(_req, res) {
  const body = /** @type {any} */ (res.locals.validatedBody);
  const result = await submitLead(body);
  res.status(201).json(result);
}
