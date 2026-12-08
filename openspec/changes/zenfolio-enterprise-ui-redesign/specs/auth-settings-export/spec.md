# Spec Delta

## Purpose

Defines enterprise styling, form validation clarity, and consistency across authentication flows, settings/info dialogs, data export controls, theme controls, and public landing entry points.

## ADDED Requirements

### Requirement: Unified enterprise authentication experience
The system SHALL align `Login`, `Sign up`, `Reset password`, and `AuthModal` views under the shared design system with clear field labels, accessible inline validation, touch-sized inputs, password visibility toggles, and smooth loading-skeleton transitions.

#### Scenario: Submitting invalid credentials or toggling auth modes
- **WHEN** a user enters malformed email/short password or switches between Sign in, Sign up, and Reset on desktop or mobile
- **THEN** errors announce accessibly (`role="alert"` / inline helper), inputs remain `>= 16px` on touch screens, focus stays predictable, and Firebase Auth semantics remain untouched

### Requirement: Consistent Export, Help, Display Name, and Data Status surfaces
The system SHALL format `ExportPortfolio` controls, Display Name editing, Help guide, and Data & Integrations modal with unified surface tokens, keyboard semantics, and explicit currency/scope clarity without changing CSV/XLSX data generation behavior.

#### Scenario: Exporting data and inspecting integration status
- **WHEN** a user opens Account Display Name, Help guide, Data & Integrations, or triggers CSV/XLSX export
- **THEN** dialogs size cleanly within `100dvh` with internal scroll containment and consistent primary/secondary button hierarchy

### Requirement: Cohesive Landing visual alignment without regression
The system SHALL refine public Landing chrome and preview alignment so typography, restraint, contrast, and theme tokens harmonize with the redesigned application while retaining existing route transitions and marketing information hierarchy cleanly.

#### Scenario: Visiting unauthenticated Landing or invalid routes
- **WHEN** an unauthenticated visitor lands on `/` or a mistyped route
- **THEN** Landing renders cleanly across light/dark themes and responsive breakpoints without unstyled token drift, and invalid routes display a consistent enterprise 404 screen
