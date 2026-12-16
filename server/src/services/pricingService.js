import { listActiveCatalogue } from '../repositories/pricingRepository.js';

/**
 * Public price catalogue used by the workload form and shown with dated sources.
 */
export async function getPublicCatalogue() {
  const models = await listActiveCatalogue();
  const dateChecked = models
    .map((model) => model.dateChecked)
    .sort()
    .at(-1) ?? null;

  return {
    models,
    dateChecked,
    pricingUnit: 'per_1m_tokens',
    currency: 'USD',
    meterlineDiscountPercent: 20,
    assumptions: [
      'Routing eligibility is a documented task-type × quality-requirement heuristic, not measured traffic.',
      'Caching applies only where the provider documents a cached-input price.',
      'Batch applies only where the provider documents batch pricing; batch and caching are not stacked.',
      'The 20% Meterline committed-capacity discount is an assignment assumption, not a provider-wide offer.',
    ],
  };
}
