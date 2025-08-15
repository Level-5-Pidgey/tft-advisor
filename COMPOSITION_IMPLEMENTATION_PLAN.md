# TFT Advisor - Composition Recommendation System Implementation Plan

## Overview

This document outlines the implementation plan for adding a composition recommendation system to the TFT Advisor application. The system will scrape data from MetaTFT (and potentially other sources) and provide optimal team composition recommendations based on the player's current board state.

## Key Design Decisions

- **Startup-only data loading**: Compositions loaded once at server startup
- **In-memory storage**: All data kept in memory for <50ms response times
- **Disk caching**: 24-hour cache to speed up server restarts
- **Extensible architecture**: Easy to add new data sources later

## Implementation Phases

### Phase 1: Core Infrastructure

- [ ] Create `src/types/composition.ts` with core interfaces:
    - [ ] `CompositionData` interface
    - [ ] `UnitData`, `ItemBuild`, `TraitData` interfaces
    - [ ] `RecommendationScore` interface
    - [ ] `DataSourceConfig` interface

- [ ] Create abstract `DataSource` base class:
    - [ ] `src/services/dataSources/DataSource.ts`
    - [ ] Define abstract methods for fetching compositions
    - [ ] Add error handling and retry logic
    - [ ] Include data transformation utilities

- [ ] Create `CompositionManager` service:
    - [ ] `src/services/compositionManager/CompositionManager.ts`
    - [ ] Implement startup initialization
    - [ ] Add disk caching logic
    - [ ] Handle multiple data sources
    - [ ] Add composition lookup methods

### Phase 2: MetaTFT Data Source

- [ ] Implement MetaTFT scraper:
    - [ ] `src/services/dataSources/MetaTFTSource.ts`
    - [ ] Fetch from `https://api-hc.metatft.com/tft-comps-api/comps_data`
    - [ ] Parse cluster data into standardized format
    - [ ] Extract unit builds and item priorities
    - [ ] Handle API errors gracefully

- [ ] Add detailed composition fetching:
    - [ ] Fetch details for top 30 compositions
    - [ ] Parse matchup data
    - [ ] Extract augment recommendations
    - [ ] Generate guide URLs

- [ ] Create data transformation utilities:
    - [ ] Convert MetaTFT format to unified model
    - [ ] Handle missing or malformed data
    - [ ] Validate data integrity

### Phase 3: Recommendation Engine

- [ ] Create recommendation engine:
    - [ ] `src/services/recommendationEngine/RecommendationEngine.ts`
    - [ ] Implement core scoring algorithm
    - [ ] Add item matching logic (+2 exact, +1 component)
    - [ ] Add unit matching logic (+2 core, +1 flex)
    - [ ] Add augment synergy scoring

- [ ] Implement scoring utilities:
    - [ ] `src/services/recommendationEngine/scoringAlgorithms.ts`
    - [ ] Calculate feasibility scores
    - [ ] Identify missing pieces
    - [ ] Rank by total score
    - [ ] Add stage-based adjustments

- [ ] Optimize for performance:
    - [ ] Pre-calculate static scores
    - [ ] Use efficient data structures
    - [ ] Minimize iterations
    - [ ] Target <10ms scoring time

### Phase 4: Backend Integration

- [ ] Add server endpoints:
    - [ ] `GET /api/compositions/status` - Check data status
    - [ ] `POST /api/recommendations` - Get recommendations
    - [ ] `GET /api/compositions/:id` - Get composition details
    - [ ] `POST /api/admin/compositions/refresh` - Manual refresh

- [ ] Integrate with existing server:
    - [ ] Initialize CompositionManager on startup
    - [ ] Add to server.ts after AssetManager
    - [ ] Handle initialization errors
    - [ ] Add health check integration

- [ ] Implement caching:
    - [ ] Create `data/` directory for cache
    - [ ] Save compositions.json on update
    - [ ] Load from cache on startup
    - [ ] Add cache validation (24h expiry)

### Phase 5: Frontend Integration

- [ ] Create recommendation components:
    - [ ] `src/components/recommendations/RecommendationPanel.tsx`
    - [ ] `src/components/recommendations/CompositionCard.tsx`
    - [ ] `src/components/recommendations/MissingPieces.tsx`
    - [ ] Add to main App layout

- [ ] Connect to board state:
    - [ ] Listen to board state changes
    - [ ] Debounce API calls (500ms)
    - [ ] Show loading states
    - [ ] Handle errors gracefully

- [ ] Implement UI features:
    - [ ] Display top 5 recommendations
    - [ ] Show scores and missing pieces
    - [ ] Add guide links (open in new tab)
    - [ ] Highlight owned units/items

### Phase 6: Testing & Polish

- [ ] Add error handling:
    - [ ] Network failures
    - [ ] Invalid data
    - [ ] Empty results
    - [ ] Timeout handling

- [ ] Performance testing:
    - [ ] Verify <50ms response times
    - [ ] Test with 100+ compositions
    - [ ] Profile memory usage
    - [ ] Optimize bottlenecks

- [ ] User experience:
    - [ ] Add tooltips for scores
    - [ ] Improve visual hierarchy
    - [ ] Add keyboard shortcuts
    - [ ] Test responsiveness

### Phase 7: Future Enhancements

- [ ] Additional data sources:
    - [ ] TFT Academy scraper
    - [ ] Tactics.tools scraper
    - [ ] Aggregate multiple sources

- [ ] Advanced features:
    - [ ] Composition transitions
    - [ ] Pivot recommendations
    - [ ] Matchup analysis
    - [ ] Historical trends

- [ ] Quality of life:
    - [ ] Favorite compositions
    - [ ] Custom scoring weights
    - [ ] Export/import builds
    - [ ] Offline mode

## Success Metrics

- [ ] Architecture supports multiple data sources
- [ ] Recommendations return in <50ms
- [ ] Data updates complete in <30 seconds
- [ ] Memory usage stays under 100MB
- [ ] Zero runtime API calls during gameplay

## Notes

- Keep this document updated as phases complete
- Add completion dates for tracking
- Document any deviations from plan
- Include lessons learned
