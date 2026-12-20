import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Loader2 } from 'lucide-react';

import {
  MONTHLY_SPEND_BANDS,
  MONTHLY_SPEND_BAND_LABELS,
} from '@tokenpilot/shared/enums';

import { Alert, AlertDescription, AlertTitle } from '../ui/alert.jsx';
import { Button } from '../ui/button.jsx';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../ui/card.jsx';
import { Input } from '../ui/input.jsx';
import { Label } from '../ui/label.jsx';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select.jsx';
import { api } from '../../lib/api.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NO_BAND = 'prefer_not_to_say';

/** @param {...(string|false|undefined)} ids */
function describedBy(...ids) {
  const value = ids.filter(Boolean).join(' ');
  return value || undefined;
}

/**
 * Lead capture. Collects only consented contact details plus an optional spend
 * band; the report id is linked server-side. No credentials are requested.
 *
 * @param {{
 *   reportPublicId: string,
 *   source: 'dashboard'|'price_alerts'|'public_report'|'landing',
 *   heading: string,
 *   description: string,
 *   ctaLabel: string
 * }} props
 */
export default function LeadForm({ reportPublicId, source, heading, description, ctaLabel }) {
  const [submitted, setSubmitted] = useState(false);
  const [requestError, setRequestError] = useState('');
  const {
    control,
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: { email: '', company: '', role: '', monthlySpendBand: '' },
  });

  async function onSubmit(values) {
    setRequestError('');
    try {
      await api.createLead({
        email: values.email.trim(),
        company: (values.company || '').trim() || undefined,
        role: (values.role || '').trim() || undefined,
        monthlySpendBand: values.monthlySpendBand || undefined,
        reportPublicId,
        source,
      });
      setSubmitted(true);
    } catch (error) {
      const rateLimited = error && error.code === 'RATE_LIMITED';
      setRequestError(
        rateLimited
          ? 'Too many requests. Try again later.'
          : error instanceof Error
            ? error.message
            : 'The request could not be submitted. Please try again.',
      );
    }
  }

  if (submitted) {
    return (
      <Card className="p-6">
        <div
          role="status"
          className="rounded-lg border border-success-border bg-success-soft/50 p-5"
        >
          <p className="text-sm font-semibold text-foreground">
            Thanks — your details were received.
          </p>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            We&apos;ll only use this to follow up about this report. No provider credentials were
            requested, and the email is never shown on the public report.
          </p>
        </div>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{heading}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          {requestError ? (
            <Alert variant="destructive">
              <AlertTitle>The request was not submitted</AlertTitle>
              <AlertDescription>{requestError}</AlertDescription>
            </Alert>
          ) : null}

          <fieldset disabled={isSubmitting} className="min-w-0 space-y-4">
            <div>
              <Label htmlFor="lead-email">Work email</Label>
              <Input
                id="lead-email"
                type="email"
                autoComplete="email"
                className="mt-1.5"
                placeholder="you@company.com"
                aria-invalid={errors.email ? 'true' : undefined}
                aria-describedby={describedBy(errors.email && 'lead-email-error')}
                {...register('email', {
                  required: 'Enter a work email address.',
                  pattern: {
                    value: EMAIL_PATTERN,
                    message: 'Enter a valid email address.',
                  },
                  maxLength: {
                    value: 254,
                    message: 'Email must be 254 characters or fewer.',
                  },
                })}
              />
              {errors.email ? (
                <p id="lead-email-error" className="mt-1.5 text-xs text-danger">
                  {errors.email.message}
                </p>
              ) : null}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="lead-company">
                  Company
                  <span className="ml-1.5 text-xs font-normal text-subtle-foreground">
                    Optional
                  </span>
                </Label>
                <Input
                  id="lead-company"
                  type="text"
                  autoComplete="organization"
                  className="mt-1.5"
                  maxLength={200}
                  aria-invalid={errors.company ? 'true' : undefined}
                  aria-describedby={describedBy(
                    'lead-company-hint',
                    errors.company && 'lead-company-error',
                  )}
                  {...register('company', {
                    maxLength: {
                      value: 200,
                      message: 'Company must be 200 characters or fewer.',
                    },
                  })}
                />
                <p id="lead-company-hint" className="mt-1.5 text-xs text-subtle-foreground">
                  Used only for follow-up.
                </p>
                {errors.company ? (
                  <p id="lead-company-error" className="mt-1.5 text-xs text-danger">
                    {errors.company.message}
                  </p>
                ) : null}
              </div>

              <div>
                <Label htmlFor="lead-role">
                  Role
                  <span className="ml-1.5 text-xs font-normal text-subtle-foreground">
                    Optional
                  </span>
                </Label>
                <Input
                  id="lead-role"
                  type="text"
                  autoComplete="organization-title"
                  className="mt-1.5"
                  placeholder="e.g. Platform lead"
                  maxLength={100}
                  aria-invalid={errors.role ? 'true' : undefined}
                  aria-describedby={describedBy('lead-role-hint', errors.role && 'lead-role-error')}
                  {...register('role', {
                    maxLength: {
                      value: 100,
                      message: 'Role must be 100 characters or fewer.',
                    },
                  })}
                />
                <p id="lead-role-hint" className="mt-1.5 text-xs text-subtle-foreground">
                  Optional context for the follow-up.
                </p>
                {errors.role ? (
                  <p id="lead-role-error" className="mt-1.5 text-xs text-danger">
                    {errors.role.message}
                  </p>
                ) : null}
              </div>
            </div>

            <div>
              <Label htmlFor="lead-spend">
                Monthly LLM spend
                <span className="ml-1.5 text-xs font-normal text-subtle-foreground">
                  Optional
                </span>
              </Label>
              <Controller
                control={control}
                name="monthlySpendBand"
                render={({ field }) => (
                  <Select
                    value={field.value || NO_BAND}
                    onValueChange={(value) => field.onChange(value === NO_BAND ? '' : value)}
                  >
                    <SelectTrigger
                      id="lead-spend"
                      className="mt-1.5"
                      aria-describedby="lead-spend-hint"
                      onBlur={field.onBlur}
                    >
                      <SelectValue placeholder="Prefer not to say" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NO_BAND}>Prefer not to say</SelectItem>
                      {MONTHLY_SPEND_BANDS.map((band) => (
                        <SelectItem key={band} value={band}>
                          {MONTHLY_SPEND_BAND_LABELS[band]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <p id="lead-spend-hint" className="mt-1.5 text-xs text-subtle-foreground">
                Helps make the follow-up relevant. Stored separately from the report.
              </p>
            </div>
          </fieldset>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-sm text-xs leading-5 text-subtle-foreground">
              Your email is stored separately from the public report and is never shown on it.
              We never ask for provider credentials.
            </p>
            <Button type="submit" disabled={isSubmitting} className="shrink-0">
              {isSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Sending…
                </>
              ) : (
                ctaLabel
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
