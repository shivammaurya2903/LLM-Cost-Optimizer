# TokenPilot --- Development Log

This log records the development history visible in the commit history
of
[shivammaurya2903/LLM-Cost-Optimizer](https://github.com/shivammaurya2903/LLM-Cost-Optimizer).

**Branch reviewed:** `main`\
**Latest commit reviewed:** `47c16e6` --- 2026-12-21\
**Date convention:** Dates are taken from commit timestamps. Commit
messages are summarized; this log does not claim that unrecorded work,
tests, interviews, or deployments occurred.

------------------------------------------------------------------------

## Development timeline

### 2026-12-16 --- Project foundation and core MVP

  -----------------------------------------------------------------------
  Commit                              Recorded change
  ----------------------------------- -----------------------------------
  `33aa8fe`                           Added the implementation plan,
                                      requirements checklist, and
                                      technical decisions.

  `36069c7`                           Scaffolded TokenPilot with workload
                                      input, a pricing catalogue, and the
                                      API foundation.

  `4fdf65c`                           Added unit and integration tests
                                      for reports, leads, and LLM
                                      services.

  `dcc17bc`                           Added plain-English workload
                                      intake, a results dashboard, and
                                      report APIs.

  `6089ffc`                           Implemented the deterministic cost
                                      engine, Open Graph images, and
                                      report/privacy APIs.

  `134af7d`                           Added the intake review flow,
                                      results dashboard, and lead-capture
                                      UI.

  `d87936d`                           Recorded implementation evidence,
                                      API contracts, and cost-engine
                                      design.

  `95d126e`                           Added formatting helpers, a
                                      document-title hook, preferences
                                      management, and report history.
  -----------------------------------------------------------------------

**Milestone:** The initial application foundation and major MVP flows
were recorded: workload intake, pricing/cost calculations, reports, lead
capture, and supporting tests.

### 2026-12-17 --- Product pages and documentation

  -----------------------------------------------------------------------
  Commit                              Recorded change
  ----------------------------------- -----------------------------------
  `1c5900a`                           Added Reports, Review, and Settings
                                      pages with corresponding tests and
                                      functionality.

  `e6d415a`                           Refactored LeadForm into the report
                                      directory and updated DashboardPage
                                      structure.

  `668a5a4`                           Added retrospective and
                                      technical-decision documentation,
                                      tests, and a unit-economics
                                      framework.

  `a8ba6d2`                           Merged the `main` branch.
  -----------------------------------------------------------------------

**Milestone:** The application structure expanded to include additional
product pages, while project decisions, retrospective notes, and
testing/economics documentation were recorded.

### 2026-12-19 --- Cost and budget management

  -----------------------------------------------------------------------
  Commit                              Recorded change
  ----------------------------------- -----------------------------------
  `162be92`                           Enhanced cost reporting and budget
                                      management, including budget
                                      ceilings and database URL handling.

  -----------------------------------------------------------------------

**Milestone:** Cost reporting and budget-management behavior received
further implementation work.

### 2026-12-20 --- Database and configuration

  -----------------------------------------------------------------------
  Commit                              Recorded change
  ----------------------------------- -----------------------------------
  `6c829bd`                           Removed older retrospective,
                                      technical-decision, testing, and
                                      unit-economics documents described
                                      in the commit message as containing
                                      placeholders or unmeasured values.

  `621590a`                           Added unit tests for the pricing
                                      repository, pricing service, and
                                      public-report lifecycle.

  `7ade7ec`                           Updated the CSS color palette for
                                      improved UI consistency.

  `ec9f4e7`                           Migrated the database from MySQL to
                                      PostgreSQL, including schema,
                                      migrations, seed, environment, and
                                      test configuration changes.

  `142a22b`                           Implemented CORS-origin handling
                                      and API base URL resolution for
                                      production and development.

  `dbee8fc`                           Updated environment configuration
                                      and PostgreSQL connection handling.
  -----------------------------------------------------------------------

**Milestone:** The persistence layer moved to PostgreSQL, and
application configuration was updated for database connectivity and
environment-specific API access.

### 2026-12-21 --- Data handling and documentation

  -----------------------------------------------------------------------
  Commit                              Recorded change
  ----------------------------------- -----------------------------------
  `8e616dd`                           Introduced numeric and boolean
                                      coercion helpers for values such as
                                      PostgreSQL decimal strings, BigInt,
                                      and `1`/`0` flags; added unit tests
                                      for the helpers.

  `3641f4e`                           Added documentation and tests,
                                      including prompt documentation, a
                                      retrospective, testing guidance,
                                      and a unit-economics framework.

  `47c16e6`                           Updated the README to reflect the
                                      migration from MySQL to PostgreSQL.
  -----------------------------------------------------------------------

**Milestone:** Data coercion consistency was improved, project
documentation was added, and the README was aligned with the
PostgreSQL-based setup.

------------------------------------------------------------------------

## Current recorded technical direction

The latest reviewed commit history records these project decisions and
changes:

-   **Frontend:** React and Vite-based client application.
-   **Backend:** Node.js and Express API.
-   **Database:** PostgreSQL, following the migration recorded on
    2026-12-20.
-   **Data access:** Prisma ORM, reflected in the repository's database
    setup.
-   **Testing:** Vitest-based unit and integration tests are present in
    the repository history.
-   **Core product areas:** workload intake, model/pricing catalogue,
    cost comparison, reports, lead capture, and budget management.

This section summarizes the recorded repository direction. Verify
current source files and configuration before treating every item as a
complete or deployed capability.

------------------------------------------------------------------------

## Verification and evidence policy

This document is based on commit metadata and commit subjects visible in
the repository history. A commit message is evidence that a change was
recorded, but it does not independently prove:

-   that every feature is complete or working in production;
-   that a particular test suite passed;
-   that a deployment occurred;
-   that a customer interview or user validation took place;
-   that a performance, security, or business metric was achieved.

Add future entries when changes are committed. Include the commit hash,
date, concise change summary, and links to relevant pull requests,
issues, test runs, or release records where available.

## How to update this log

For each meaningful development milestone:

1.  Record the date and commit hash.
2.  Describe the actual change, not the intended or planned change.
3.  Link relevant evidence such as a pull request, test run, issue, or
    release.
4.  Keep failed, reverted, and superseded work visible when it
    materially explains the project's history.
5.  Do not report test results, customer feedback, deployments, or
    metrics without supporting evidence.
