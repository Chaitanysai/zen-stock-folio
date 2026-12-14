## ADDED Requirements
### Requirement: Readable price status
The overview SHALL preserve visible status content and horizontal breathing room without hiding or truncating price information.

#### Scenario: Narrow status with update time
- **WHEN** the overview renders at 768 or 390 pixels in either theme
- **THEN** the dot, full label and optional time remain inside the status surface with positive inline insets and toolbar actions stay within their bounds

### Requirement: Grouped account summary
The overview SHALL distinguish the account total from its four supporting figures using a coherent divided surface.

#### Scenario: Empty or populated account
- **WHEN** the user opens Overview
- **THEN** all existing figures and controls remain accessible and signed values retain their meaning

### Requirement: Integrated sample statement
The hero SHALL present sample figures, plot and allocation as a single composition with no card obstructing the plotted data.

#### Scenario: Responsive hero
- **WHEN** the viewport changes between desktop, tablet and mobile
- **THEN** the sample disclosure remains visible, the plot stays clear and the CTAs remain reachable with either motion preference
