# Spec Delta

## Purpose

Defines scannable Watchlist planning surfaces, Price Alerts management and triggered-alert states, and Holdings News presentation with non-emoji status indicators.

## ADDED Requirements

### Requirement: Scannable Watchlist with discoverable actions
The system SHALL present Watchlist items with aligned prices, entry-zone ranges, stop-loss, targets, technical indicators, clear in-zone/outside-zone badges, and easily discoverable add/edit/remove actions without overcrowding mobile or desktop rows.

#### Scenario: Inspecting, adding, editing, and removing Watchlist symbols
- **WHEN** a user opens Watchlist on desktop (`1280px`/`1440px`) or mobile (`390px`)
- **THEN** each row displays symbol, sector, current price, entry zone, and plan status clearly, duplicate ticker additions remain blocked with inline validation errors, and edit/delete actions stay accessible

### Requirement: Iconographic non-emoji status communication across Watchlist and Alerts
The system SHALL render Watchlist status badges, Alert type selectors (`Target Hit`, `Stop Loss Hit`, `Entry Zone`), and Alert condition cards using geometric monochrome icons paired with explicit text labels rather than emoji glyphs.

#### Scenario: Creating and reviewing Price Alerts
- **WHEN** a user opens the Create Price Alert dialog or views active and triggered alerts
- **THEN** alert types display monochrome icons plus text labels (zero emoji), numeric targets format cleanly, and dismiss/delete buttons retain confirmation or feedback safety

### Requirement: Editorial Holdings News feed alignment
The system SHALL align Holdings News cards, sentiment tags, loading skeletons, connectivity states, and empty/unconfigured messages with the shared enterprise surface, typography, and color system.

#### Scenario: Browsing portfolio headlines and sentiment badges
- **WHEN** headlines load for the user's holdings or no matching articles are available
- **THEN** news rows maintain predictable spacing without layout shift, pair sentiment icons with text badges, and render explicit degraded/empty states cleanly
