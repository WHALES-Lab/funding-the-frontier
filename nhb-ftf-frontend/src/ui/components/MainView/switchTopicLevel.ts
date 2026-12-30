import { EMPTY_GRANT_SELECTION } from '../../../types/grantSelection';
import { InteractionTypes } from '../../../types/data';
import { CitationFlowType } from '../../../types/data.global';

/**
 * Change the topic levels and re-compute the main view.
 * Clears the previous layout first: otherwise the citation flow draws the new links with the old node positions and crashes.
 * Keeps the current mode and impact type. Used by the topic level picker, the prediction level dialog and the right-click menu.
 */

// Bound action creators used here (from `bindActionCreators(actionCreators, dispatch)`)
type Actions = { [name: string]: (...args: any[]) => any }

export const switchTopicLevel = (
  actions: Actions,
  newFieldLevelRange: InteractionTypes.UIParamFieldLevelRangeDict,
  citationFlowType: string,
  impactType: string,
) => {
  resetMainViewLayout(actions, citationFlowType, impactType);
  // New levels (current mode only) -> the main view re-fetches its data (or restores it from its cache)
  actions.updateFieldLevelRange(newFieldLevelRange);
};

/**
 * Clear the layout of the current main view before its data changes (new topic levels, or switching to a mode whose
 * levels differ): see the comment above. `citationFlowType` = the mode the main view will show.
 */
export const resetMainViewLayout = (
  actions: Actions,
  citationFlowType: string,
  impactType: string,
) => {
  const isPrediction = citationFlowType === CitationFlowType.PREDICTION;

  // Clear the main view graph state (keep the mode and the impact type)
  actions.setShowEntityFieldLevelGraph(false);
  actions.updateIsEntityTypeGraphFinished(false);
  actions.isShowHistoricalGraph(!isPrediction);
  actions.isShowPredictionGraph(isPrediction);
  actions.updateHighlightedGrantFieldID('all');
  actions.isShowLeafNode(true);
  actions.updateIsInitializeBubbleTreemapFinished(false);
  actions.updateIsOptimizedBubbleTreemapFinished(false);
  actions.isShowWordle(false);
  actions.isShowPredictionFlow(false);
  actions.isShowHistoricalFlow(false);

  // Clear the layout data of the previous main view
  actions.updateEntityTypeLayoutData([]);
  actions.updateLeafNodeSizeScale(0, '');
  actions.updateLeafNodeInitialPositionList({ leafNodePositionList: [], bubbleTreemapEntityTypeCenterXYList: [] });
  actions.updateBubbleTreemapGeometryGroup([]);
  actions.updateWordlePosition({ left: 0, top: 0 });
  actions.updateWordleEntity({ entity: '', fieldID: '' });

  // Clear selections: historical (impact field / grant field) and prediction (clicked topic + PI view lists)
  actions.updateSelectedImpactEntityField({});
  actions.updatePredictionSearchResult({ entity: '', fieldIDList: [] });
  actions.updatePredictionGrants4PIView(EMPTY_GRANT_SELECTION, EMPTY_GRANT_SELECTION);
  actions.onClickGrantFieldNode({ grantFieldID: '', grantFieldName: '', impactType: impactType });
  actions.onClickImpactFieldNode({ impactType: '', impactEntity: '', impactFieldID: '' });

  // Clear node positions (OptimizedBubbleTreemap, GrantTypeNode, EntityFieldLevelCitationFlow)
  actions.updateLeafNodePositionList({ leafNodePositionList: [], bubbleTreemapEntityTypeCenterXYList: [] });
  actions.updateEntityFieldGraph_InputData([]);
  actions.updateGrantFieldNodePosition({ grantNodePositionList: [], isDrawGrantTypeNodeFinished: false });
  actions.updateNodePositionList([]);
};
