## ADDED Requirements
### Requirement: Theme consistency
The system SHALL expose shared color, typography, tabular number, spacing, radius, elevation and motion tokens in both themes.

#### Scenario: Changing theme
- **WHEN** a user switches themes and opens a dialog
- **THEN** the page and portal use the selected theme, preserve saved accents and meet 4.5:1 normal text and 3:1 essential control contrast

### Requirement: Responsive and accessible primitives
Shared components SHALL retain focus indicators, 44px mobile targets and readable financial data.

#### Scenario: Small screen with reduced motion
- **WHEN** a user enables reduced motion at 390px width
- **THEN** nonessential animation stops, focus stays visible and content fits without page overflow

### Requirement: Visual regression coverage
The project SHALL support repeatable comparisons using deterministic data.

#### Scenario: Comparing the foundation
- **WHEN** the visual suite runs
- **THEN** public and dashboard samples are captured in both themes at 390, 768 and 1440px widths
