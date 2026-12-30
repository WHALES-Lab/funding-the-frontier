// components/MainView/EntityFieldLevelCitationFlow/selectors.ts
import { createSelector } from 'reselect';
import type { State } from '../../../../state';

// Readiness flag: combine the 6 flags (use !! to avoid undefined)
export const selectReady = createSelector(
  (s: State) => !!s.uiReducer?.isShowHistoricalFlow,
  (s: State) => !!s.uiReducer?.isShowPredictionFlow,
  (s: State) => !!s.dataReducer?.isDrawGrantTypeNodeFinished,
  (s: State) => !!s.dataReducer?.isEntityTypeGraphFinished,
  (s: State) => !!s.uiReducer?.isInitializeBubbleTreemapFinished,
  (s: State) => !!s.uiReducer?.isOptimizedBubbleTreemapFinished,
  (H, P, g, et, init, opt) => ((H || P) && g && et && init && opt)
);

// Graph inputs: return the same reference on a cache hit
export const selectGraphInputs = createSelector(
  (s: State) => s.dataReducer?.leafNodePosition_BubbleCenter?.leafNodePositionList ?? [],
  (s: State) => s.dataReducer?.leafNodePosition_BubbleCenter?.bubbleTreemapEntityTypeCenterXYList ?? [],
  (s: State) => s.dataReducer?.entityFieldGraph_InputData ?? [],
  (s: State) => s.dataReducer?.grantNodePositionList ?? [],
  (leaf, centers, fieldData, grants) => ({ leaf, centers, fieldData, grants })
);
