# TFT Composition Advisor

**Goal:** Help TFT players choose team compositions based on their current items, units, and augments.
This app will be used on the desktop by a single user ONLY - meaning less considerations can be made about mobile formatting or logging/security.

## Development Standards

### Package Management & Dependencies
- **Use Bun instead of npm/yarn** for all package operations (`bun install`, `bun add`, `bun run`)
- **Always confirm before installing new packages** - ask user first before adding dependencies
- Keep dependencies minimal and justified
- Don't create functions or files that aren't strictly necessary for the current task at hand

### TypeScript Standards
- **Strict TypeScript**: Enable strict mode, no `any` types allowed
- Use proper type definitions for all variables, functions, and components
- Prefer interfaces over types for object shapes
- Use union types and type guards instead of `any`
- Properly type all React props, state, and event handlers

### React Expectations
- Use functional components with hooks (no class components)
- Proper dependency arrays in useEffect/useMemo/useCallback
- Extract custom hooks for reusable logic
- Use TypeScript generics for reusable components
- Implement proper error boundaries

### Code Quality
- Use meaningful variable and function names
- Avoid self-descriptive comments as much as possible
- Prefer explicit imports over barrel exports
- Handle loading and error states properly
- Use proper async/await patterns (no dangling promises)
- Implement proper cleanup in useEffect hooks

## Core Features

### 1. Data Sources
- Scrape team compositions from TFT meta sites (MetaTFT, Tactics.tools, TFT Academy)
- Extract: comp name/tier, units, items, augments, traits, guide URLs
- Extensible scraper architecture for adding new sources

### 2. Board State Input
- **Items**: Visual grid with click to add/increment, display counts
- **Units**: Organized by cost (1-5), click for star levels (1★/2★/3★)
- **Augments**: Three searchable dropdowns
- **Optional**: Current level, gold, stage

### 3. Recommendation Engine
Score compositions based on:
- **Items**: +2 for exact matches, +1 for components, penalties for wrong damage types
- **Units**: +2 for core units, +1 for flexible units, star level bonuses
- **Augments**: Direct matches and trait synergies

### 4. Results
- Top 5 recommendations with scores and missing pieces
- Direct links to original guides
- Visual board preview

## Technical Requirements

### Stack
- Frontend: Vite + React + TypeScript
- Styling: Tailwind CSS
- Scraping: Puppeteer/Playwright
- State: React Context or Zustand

### Asset Management
- Download TFT assets from Riot Data Dragon API
- Auto-update when new game version detected
- Cache item/unit/augment images and data locally

### Performance
- **Critical**: Instant responsiveness for ALT+TAB usage during games (<50ms)
- Scraping complete within 30 seconds
- Recommendations calculated instantly (<100ms)
- No database - in-memory data only

### Architecture Priorities
1. Extensible scraper system (abstract base class)
2. Fast UI optimized for quick mid-game usage
3. Unified data model across all sources
4. Keyboard navigation support

## MVP Scope
1. Riot Data Dragon integration
2. MetaTFT scraper
3. Basic input UI (items/units/augments)
4. Simple scoring (exact matches)
5. Top 5 results with guide links

## Success Criteria
- Provides relevant recommendations aligned with player's board state
- Fast enough for use during actual gameplay
- Successfully manages game assets automatically
- Architecture supports adding new data sources easily
