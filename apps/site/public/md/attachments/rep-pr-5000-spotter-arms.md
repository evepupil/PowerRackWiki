# REP Fitness PR-5000 Spotter Arms 2.0

- **Slug**: `rep-pr-5000-spotter-arms`
- **Brand**: REP Fitness (`rep-fitness`)
- **Category**: `spotter_arms`
- **Mount Type**: `wrap_3_side`
- **Canonical Page**: https://powerrackwiki.com/attachments/rep-pr-5000-spotter-arms/
- **Availability**: `current`
- **Regions**: NA, EU, UK
- **Confidence**: `caliper_measured`
- **Official Source**: https://repfitness.com/products/spotter-arms-2-0
- **Last Verified**: 2026-12-24

## Mounting & Tolerance Specifications

| Specification | Value |
| :--- | :--- |
| Pin Diameter | 25.4 mm (1") |
| Pin Count | 2 |
| Pin Center-to-Center Span | 200 mm |
| Target Upright Cross-Section | 75 x 75 mm (75×75mm) |
| Target Inside Span Width | N/A |
| Requires 4-Sided Holes | No |
| UHMW Lined | Yes |
| Safety-Critical Load-Bearing | Yes |
| Single-Pin Downgrade Allowed | No |
| Weight Capacity | 453.59 kg (1000 lb) |
| Official MSRP | USD 244.99 |

## Verified Rack Compatibility Overrides

- **`rep-pr-4000` -> L4_incompatible** (`pin_larger_than_hole`): PR-5000 Spotter Arms use 1" (25.4mm) pins which physically cannot fit inside PR-4000 5/8" (15.875mm) upright holes. ([Source](https://repfitness.com/products/spotter-arms-2-0), verified 2026-12-24)
- **`rogue-monster` -> L4_incompatible** (`tube_too_tight`): Metric 75.0mm REP PR-5000 spotter arm bracket binds on true 76.2mm Rogue Monster tubing and exhibits 3.2mm pin drift (200mm vs 203.2mm span). ([Source](https://www.roguefitness.com/rogue-rm-4-bolt-together-monster-rack-2-0), verified 2026-12-24)
