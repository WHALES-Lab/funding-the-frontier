import { ActionType } from '../action-types';
import { Dispatch } from 'redux';
import { Action } from '../actions/index';

import {
  GrantViewTypes,
  QueryViewTypes,
  InteractionTypes,
  MainViewTypes,
  TooltipTypes,
} from '../../types/data';

import {
  getGrantSelectionAPI,
  getPredictedGrantsAPI,
  getGrantViewDataAPI,
  getPIViewDataAPI,
  getPIViewCardListDataAPI,
  getPIViewPredictedCardListDataAPI,
  PICardListQuery,
  getImpactStatisticsViewDataAPI,
  getGrantSelectionUsingGrantFieldAPI,
  getImpactEntityViewDirectPaperDataAPI,
  getImpactEntityViewDirectPatentDataAPI,
  getImpactEntityViewDirectClinicalTrialDataAPI,
  getImpactEntityViewDirectClinicalTrialTypeDataAPI,
  getImpactEntityViewIndirectPatentDataAPI,
  getImpactEntityViewIndirectClinicalTrialDataAPI,
  getImpactEntityViewIndirectClinicalTrialTypeDataAPI,
  getImpactEntityViewIndirectPolicyDataAPI,
  getImpactEntityViewIndirectPolicySourceCountryDataAPI,
  getImpactEntityViewIndirectPolicySourceTitleDataAPI,
  getImpactEntityViewIndirectNewsfeedDataAPI,
  getMainViewDataAPI,
  getMainViewImpactSummaryTableDataAPI,
  getMainViewlayoutOptimizationParamsAPI,
} from '../../router/api';
import { EMPTY_GRANT_SELECTION, GrantSelection, PENDING_GRANT_SELECTION } from '../../types/grantSelection';

// Query View
export const getGrantSelection = (params: QueryViewTypes.QueryViewAPIParams) => {
  return async function (dispatch: Dispatch<Action>) {
    dispatch({
      type: ActionType.GET_GRANT_SELECTION,
      payload: await getGrantSelectionAPI(params),
    });
  };
};
export const getGrantSelectionUsingGrantField = (grant_topic_code_list: number[], grantSelection: GrantSelection) => {
  return async function (dispatch: Dispatch<Action>) {
    dispatch({
      type: ActionType.GET_GRANT_SELECTION_USING_GRANT_FIELD,
      payload: await getGrantSelectionUsingGrantFieldAPI(grant_topic_code_list, grantSelection),
    });
  };
};

// Grant View
export const getGrantViewData = (grantSelection: GrantSelection) => {
  return async function (dispatch: Dispatch<Action>) {
    dispatch({
      type: ActionType.GET_GRANT_VIEW_DATA,
      payload: await getGrantViewDataAPI(grantSelection),
    });
  };
};
// UI request (no backend communication)
export const setSelectedGrantTopicList = (params: GrantViewTypes.SelectedGrantTopicUnit[]) => {
  return async function (dispatch: Dispatch<Action>) {
    dispatch({
      type: ActionType.SET_SELECTED_GRANT_TOPIC_LIST,
      selectedGrantTopicList: params,
    });
  };
};

// PI View
// `isLatest`: return false to drop a response that a newer request has superseded
export const getPIViewData = (grantSelection: GrantSelection, isLatest: () => boolean = () => true) => {
  return async function (dispatch: Dispatch<Action>) {
    const payload = await getPIViewDataAPI(grantSelection);
    if (!isLatest()) return;
    dispatch({
      type: ActionType.GET_PI_VIEW_DATA,
      payload: payload,
    });
  };
};
// `isLatest`: return false to drop a response that a newer request has superseded
export const getPIViewCardListData = (
  grantSelection: GrantSelection,
  query: PICardListQuery,
  isLatest: () => boolean = () => true
) => {
  return async function (dispatch: Dispatch<Action>) {
    const payload = await getPIViewCardListDataAPI(grantSelection, query);
    if (!isLatest()) return;
    dispatch({
      type: ActionType.GET_PI_VIEW_CARD_LIST_DATA,
      payload: payload,
    });
  };
};
export const getPIViewPredictedCardListData = (
  predictedSelection: GrantSelection,
  scopeSelection: GrantSelection,
  query: PICardListQuery,
  isLatest: () => boolean = () => true
) => {
  return async function (dispatch: Dispatch<Action>) {
    const payload = await getPIViewPredictedCardListDataAPI(predictedSelection, scopeSelection, query);
    if (!isLatest()) return;
    dispatch({
      type: ActionType.GET_PI_VIEW_PREDICTED_CARD_LIST_DATA,
      payload: payload,
    });
  };
};

// Impact Statistics View [upper-right corner view]
export const getImpactStatViewData = (grantSelection: GrantSelection) => {
  return async function (dispatch: Dispatch<Action>) {
    dispatch({
      type: ActionType.GET_IMPACT_STATISTICS_VIEW_DATA,
      payload: await getImpactStatisticsViewDataAPI(grantSelection),
    });
  };
};

// Impact Entity View [lower-right corner view]
// Impact Entity View: a chart is requested again with every topic click, and a slow older response must
// not replace a newer one. Returns a function that tells whether the request is still the latest of its type.
const latestRequest: { [actionType: string]: number } = {};
const trackRequest = (actionType: ActionType) => {
  const id = latestRequest[actionType] = (latestRequest[actionType] ?? 0) + 1;
  return () => latestRequest[actionType] === id;
};

export const getImpactEntityViewDirectPaperData = (
  grantSelection: GrantSelection,
  entity_topic: string,
  entity_level: string,
  grant_field_id: string
) => {
  return async function (dispatch: Dispatch<Action>) {
    const isLatest = trackRequest(ActionType.GET_IMPACT_ENTITY_VIEW_DIRECT_PAPER_DATA);
    const payload = await getImpactEntityViewDirectPaperDataAPI(grantSelection, entity_topic, entity_level, grant_field_id);
    if (isLatest()) dispatch({ type: ActionType.GET_IMPACT_ENTITY_VIEW_DIRECT_PAPER_DATA, payload });
  };
};
export const getImpactEntityViewDirectPatentData = (
  grantSelection: GrantSelection,
  entity_topic: string,
  entity_level: string,
  grant_field_id: string
) => {
  return async function (dispatch: Dispatch<Action>) {
    const isLatest = trackRequest(ActionType.GET_IMPACT_ENTITY_VIEW_DIRECT_PATENT_DATA);
    const payload = await getImpactEntityViewDirectPatentDataAPI(grantSelection, entity_topic, entity_level, grant_field_id);
    if (isLatest()) dispatch({ type: ActionType.GET_IMPACT_ENTITY_VIEW_DIRECT_PATENT_DATA, payload });
  };
};
export const getImpactEntityViewDirectClinicalTrialData = (
  grantSelection: GrantSelection,
  entity_topic: string,
  entity_level: string,
  grant_field_id: string
) => {
  return async function (dispatch: Dispatch<Action>) {
    const isLatest = trackRequest(ActionType.GET_IMPACT_ENTITY_VIEW_DIRECT_CLINICAL_TRIAL_DATA);
    const payload = await getImpactEntityViewDirectClinicalTrialDataAPI(grantSelection, entity_topic, entity_level, grant_field_id);
    if (isLatest()) dispatch({ type: ActionType.GET_IMPACT_ENTITY_VIEW_DIRECT_CLINICAL_TRIAL_DATA, payload });
  };
};
export const getImpactEntityViewDirectClinicalTrialTypeData = (
  grantSelection: GrantSelection,
  entity_topic: string,
  entity_level: string,
  grant_field_id: string
) => {
  return async function (dispatch: Dispatch<Action>) {
    const isLatest = trackRequest(ActionType.GET_IMPACT_ENTITY_VIEW_DIRECT_CLINICAL_TRIAL_TYPE_DATA);
    const payload = await getImpactEntityViewDirectClinicalTrialTypeDataAPI(grantSelection, entity_topic, entity_level, grant_field_id);
    if (isLatest()) dispatch({ type: ActionType.GET_IMPACT_ENTITY_VIEW_DIRECT_CLINICAL_TRIAL_TYPE_DATA, payload });
  };
};
export const getImpactEntityViewIndirectPatentData = (
  grantSelection: GrantSelection,
  entity_topic: string,
  entity_level: string,
  grant_field_id: string
) => {
  return async function (dispatch: Dispatch<Action>) {
    const isLatest = trackRequest(ActionType.GET_IMPACT_ENTITY_VIEW_INDIRECT_PATENT_DATA);
    const payload = await getImpactEntityViewIndirectPatentDataAPI(grantSelection, entity_topic, entity_level, grant_field_id);
    if (isLatest()) dispatch({ type: ActionType.GET_IMPACT_ENTITY_VIEW_INDIRECT_PATENT_DATA, payload });
  };
};
export const getImpactEntityViewIndirectClinicalTrialData = (
  grantSelection: GrantSelection,
  entity_topic: string,
  entity_level: string,
  grant_field_id: string
) => {
  return async function (dispatch: Dispatch<Action>) {
    const isLatest = trackRequest(ActionType.GET_IMPACT_ENTITY_VIEW_INDIRECT_CLINICAL_TRIAL_DATA);
    const payload = await getImpactEntityViewIndirectClinicalTrialDataAPI(grantSelection, entity_topic, entity_level, grant_field_id);
    if (isLatest()) dispatch({ type: ActionType.GET_IMPACT_ENTITY_VIEW_INDIRECT_CLINICAL_TRIAL_DATA, payload });
  };
};
export const getImpactEntityViewIndirectClinicalTrialTypeData = (
  grantSelection: GrantSelection,
  entity_topic: string,
  entity_level: string,
  grant_field_id: string
) => {
  return async function (dispatch: Dispatch<Action>) {
    const isLatest = trackRequest(ActionType.GET_IMPACT_ENTITY_VIEW_INDIRECT_CLINICAL_TRIAL_TYPE_DATA);
    const payload = await getImpactEntityViewIndirectClinicalTrialTypeDataAPI(grantSelection, entity_topic, entity_level, grant_field_id);
    if (isLatest()) dispatch({ type: ActionType.GET_IMPACT_ENTITY_VIEW_INDIRECT_CLINICAL_TRIAL_TYPE_DATA, payload });
  };
};
export const getImpactEntityViewIndirectPolicyData = (
  grantSelection: GrantSelection,
  entity_topic: string,
  entity_level: string,
  grant_field_id: string
) => {
  return async function (dispatch: Dispatch<Action>) {
    const isLatest = trackRequest(ActionType.GET_IMPACT_ENTITY_VIEW_INDIRECT_POLICY_DATA);
    const payload = await getImpactEntityViewIndirectPolicyDataAPI(grantSelection, entity_topic, entity_level, grant_field_id);
    if (isLatest()) dispatch({ type: ActionType.GET_IMPACT_ENTITY_VIEW_INDIRECT_POLICY_DATA, payload });
  };
};
export const getImpactEntityViewIndirectPolicySourceCountryData = (
  grantSelection: GrantSelection,
  entity_topic: string,
  entity_level: string,
  grant_field_id: string
) => {
  return async function (dispatch: Dispatch<Action>) {
    const isLatest = trackRequest(ActionType.GET_IMPACT_ENTITY_VIEW_INDIRECT_POLICY_SOURCE_COUNTRY_DATA);
    const payload = await getImpactEntityViewIndirectPolicySourceCountryDataAPI(grantSelection, entity_topic, entity_level, grant_field_id);
    if (isLatest()) dispatch({ type: ActionType.GET_IMPACT_ENTITY_VIEW_INDIRECT_POLICY_SOURCE_COUNTRY_DATA, payload });
  };
};
export const getImpactEntityViewIndirectPolicySourceTitleData = (
  grantSelection: GrantSelection,
  entity_topic: string,
  entity_level: string,
  grant_field_id: string
) => {
  return async function (dispatch: Dispatch<Action>) {
    const isLatest = trackRequest(ActionType.GET_IMPACT_ENTITY_VIEW_INDIRECT_POLICY_SOURCE_TITLE_DATA);
    const payload = await getImpactEntityViewIndirectPolicySourceTitleDataAPI(grantSelection, entity_topic, entity_level, grant_field_id);
    if (isLatest()) dispatch({ type: ActionType.GET_IMPACT_ENTITY_VIEW_INDIRECT_POLICY_SOURCE_TITLE_DATA, payload });
  };
};
export const getImpactEntityViewIndirectNewsfeedData = (
  grantSelection: GrantSelection,
  entity_topic: string,
  entity_level: string,
  grant_field_id: string
) => {
  return async function (dispatch: Dispatch<Action>) {
    const isLatest = trackRequest(ActionType.GET_IMPACT_ENTITY_VIEW_INDIRECT_NEWSFEED_DATA);
    const payload = await getImpactEntityViewIndirectNewsfeedDataAPI(grantSelection, entity_topic, entity_level, grant_field_id);
    if (isLatest()) dispatch({ type: ActionType.GET_IMPACT_ENTITY_VIEW_INDIRECT_NEWSFEED_DATA, payload });
  };
};

// Mainview
// Data request
export const updateMainViewLoadingLabel = (label: string) => {   // For streaming output progress manager
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.UPDATE_MAIN_VIEW_LOADING_LABEL,
      mainViewLoadingLabel: label,
    });
  };
};
export const clearMainViewData = () => {
  // Only in QueryView > handleConfirmButton(): to clean previous mainview data
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.GET_MAINVIEW_DATA,
      mainviewData: {},
    });
  };
};
// Show main view data computed before (main view cache: same topic levels and grants), without calling the backend
export const restoreMainViewData = (mainviewData: MainViewTypes.MainViewDataDict) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.GET_MAINVIEW_DATA,
      mainviewData: mainviewData,
    });
  };
};
export const getMainViewData = (
  fieldLevelDict: InteractionTypes.UIParamFieldLevelRangeDict,
  grantSelection: GrantSelection,
  isLatest: () => boolean = () => true, // false: a newer main view (other levels / mode) replaced this request
) => {
  return async function (dispatch: Dispatch<Action>) {
    // Set the initial state immediately so the user sees loading start
    dispatch({ type: ActionType.UPDATE_MAIN_VIEW_LOADING, isMainViewLoading: true });
    dispatch({
      type: ActionType.UPDATE_MAIN_VIEW_LOADING_LABEL,
      mainViewLoadingLabel: 'Loading'
    });

    const onProgress = (msg: string) => {
        dispatch({
          type: ActionType.UPDATE_MAIN_VIEW_LOADING_LABEL,
          mainViewLoadingLabel: msg,
        });
    };
    const onDone = () => {
      // Delay showing "Finalizing..." slightly so the user can see the last progress message
      setTimeout(() => {
        dispatch({
          type: ActionType.UPDATE_MAIN_VIEW_LOADING_LABEL,
          mainViewLoadingLabel: 'Finalizing...',
        });
      }, 500); // 500ms delay so the user sees the last progress
    };

    try {
      const payload = await getMainViewDataAPI(fieldLevelDict, grantSelection, onProgress, onDone);

      if (isLatest()) {
        dispatch({
          type: ActionType.GET_MAINVIEW_DATA,
          mainviewData: payload ?? {},
        });
      }

      return payload;
    } catch (err) {
      dispatch({
        type: ActionType.UPDATE_MAIN_VIEW_LOADING_LABEL,
        mainViewLoadingLabel: 'Backend unavailable. Please retry.',
      });
      throw err;
    } finally {
      dispatch({ type: ActionType.UPDATE_MAIN_VIEW_LOADING, isMainViewLoading: false });
    }
  };
};

export const getMainViewImpactSummaryTableData = (grantSelection: GrantSelection) => {
  return async function (dispatch: Dispatch<Action>) {
    dispatch({
      type: ActionType.GET_MAINVIEW_IMPACT_SUMMARY_TABLE_DATA,
      payload: await getMainViewImpactSummaryTableDataAPI(grantSelection),
    });
  };
};

// Layout steps communication
export const updateMainViewGraphDivSize = (params: { width: number, height: number }) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.UPDATE_MAINVIEW_GRAPH_DIV_SIZE,
      payload: params
    });
  };
};
// `isCurrent`: false when the layout is not needed any more (e.g. another layout algorithm was picked)
export const getMainViewlayoutOptimizationParams = (params: any, isCurrent: () => boolean = () => true) => {
  return async function (dispatch: Dispatch<Action>) {
    const layoutOptimizationParams = await getMainViewlayoutOptimizationParamsAPI(params);
    if (!isCurrent()) return;
    dispatch({
      type: ActionType.GET_MAINVIEW_LAYOUT_OPTIMIZATION_PARAMS,
      payload: layoutOptimizationParams,
    });
  };
};

export const isOptimizingMainViewLayoutFinished = (params: boolean) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.IS_OPTIMIZING_MAINVIEW_LAYOUT_FINISHED,
      isOptimizingMainViewLayoutFinished: params
    });
  };
};

export const isShowLeafNode = (params: boolean) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.IS_SHOW_LEAF_NODE,
      isShowLeafNode: params
    });
  };
};
export const updateFieldLevelRange = (params: InteractionTypes.UIParamFieldLevelRangeDict) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.UPDATE_FIELD_LEVEL_RANGE,
      fieldLevelRange: params
    });
  };
};
export const updateContextMenuImpactEntity = (params: string) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.UPDATE_CONTEXT_MENU_IMPACT_ENTITY,
      contextMenuImpactEntity: params
    });
  };
};
export const updateContextMenuPosition = (params: { left: number, top: number }) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.UPDATE_CONTEXT_MENU_POSITION,
      contextMenuPosition: params
    });
  };
};
export const isShowContextMenu = (params: boolean) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.IS_SHOW_CONTEXT_MENU,
      isShowContextMenu: params
    });
  };
};
export const updateLeafNodeSizeScaleForHighlightedGrantField = (
  leafNodeSizeScale: any,
  leafNodeSizeScaleType: string
) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.UPDATE_LEAF_NODE_SIZE_SCALE_FOR_HIGHLIGHTED_GRANT_FIELD,
      leafNodeSizeScaleForHighlightedGrantField: leafNodeSizeScale,
      leafNodeSizeScaleType: leafNodeSizeScaleType,
    });
  };
};
export const updateLeafNodeSizeScale = (leafNodeSizeScale: any, leafNodeSizeScaleType: string) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.UPDATE_LEAF_NODE_SIZE_SCALE,
      leafNodeSizeScale: leafNodeSizeScale,
      leafNodeSizeScaleType: leafNodeSizeScaleType,
    });
  };
};
let latestPredictionRequest = 0;
export const updatePredictionGrants4PIView = (
  predictedSelection: GrantSelection,
  predictedSelectionGlobal: GrantSelection
) => {
  return (dispatch: Dispatch<Action>) => {
    latestPredictionRequest += 1; // Drop the answer of a click still in progress
    dispatch({
      type: ActionType.UPDATE_PREDICTION_GRANTS_4_PI_VIEW,
      predictedSelection: predictedSelection,
      predictedSelectionGlobal: predictedSelectionGlobal,
    });
  };
};
// Get the predicted grants of the clicked impact topic, then update the PI view.
// Only the latest click counts.
export const getPredictionGrants4PIView = (
  grantSelection: GrantSelection,
  fieldLevelDict: InteractionTypes.UIParamFieldLevelRangeDict,
  impactType: string,
  entity: string,
  fieldID: string,
) => {
  return async function (dispatch: Dispatch<Action>) {
    const request = ++latestPredictionRequest;
    const update = (selected: GrantSelection, all: GrantSelection) => dispatch({
      type: ActionType.UPDATE_PREDICTION_GRANTS_4_PI_VIEW,
      predictedSelection: selected,
      predictedSelectionGlobal: all,
    });
    update(PENDING_GRANT_SELECTION, PENDING_GRANT_SELECTION);
    try {
      const predicted = await getPredictedGrantsAPI(grantSelection, fieldLevelDict, impactType, entity, fieldID);
      if (request === latestPredictionRequest) update(predicted.selected, predicted.all);
    } catch (error) {
      console.error(error);
      if (request === latestPredictionRequest) update(EMPTY_GRANT_SELECTION, EMPTY_GRANT_SELECTION);
    }
  };
};
export const updateWordleEntity = (params: { entity: string, fieldID: string }) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.UPDATE_WORDLE_ENTITY,
      wordleEntity: params
    });
  };
};
export const updateWordlePosition = (params: { left: number, top: number }) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.UPDATE_WORDLE_POSITION,
      wordlePosition: params
    });
  };
};
export const isShowWordle = (params: boolean) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.IS_SHOW_WORDLE,
      isShowWordle: params
    });
  };
};
export const updateSelectedImpactEntityField = (params: { [entity: string]: string }) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.UPDATE_SELECTED_IMPACT_ENTITY_FIELD,
      payload: params
    });
  };
};
export const isShowPredictionFlow = (params: boolean) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.IS_SHOW_PREDICTION_FLOW,
      isShowPredictionFlow: params
    });
  };
};
export const isShowHistoricalFlow = (params: boolean) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.IS_SHOW_HISTORICAL_FLOW,
      isShowHistoricalFlow: params
    });
  };
};
export const updatePredictionSearchResult = (params: MainViewTypes.PredictionSearchResult) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.UPDATE_PREDICTION_SEARCH_RESULT,
      predictionSearchResult: params
    });
  };
};
export const updateNodePositionList = (params: MainViewTypes.NodePosition[]) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.UPDATE_NODE_POSITION_LIST,
      nodePositionList: params
    });
  };
};

export const updateBubbleTreemapGeometryGroup = (params: MainViewTypes.BubbleTreemapGeometryGroup[]) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.UPDATE_BUBBLE_TREEMAP_GEOMETRY_GROUP,
      bubbleTreemapGeometryGroup: params
    });
  };
};

export const updateBubbleTreemapCircumscribedRadiiDict = (params: {[key: string]: number}) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.UPDATE_BUBBLE_TREEMAP_CIRCUMSCRIBED_RADII_DICT,
      bubbleTreemapCircumscribedRadiiDict: params
    });
  };
};

export const updateIsInitializeBubbleTreemapFinished = (params: boolean) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.UPDATE_IS_INITIALIZE_BUBBLE_TREEMAP_FINISHED,
      payload: params
    });
  };
};

export const updateIsOptimizedBubbleTreemapFinished = (params: boolean) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.UPDATE_IS_OPTIMIZED_BUBBLE_TREEMAP_FINISHED,
      payload: params
    });
  };
};

export const updateLeafNodeInitialPositionList = (params: {
  leafNodePositionList: MainViewTypes.LeafNodePosition[],
  bubbleTreemapEntityTypeCenterXYList: MainViewTypes.BubbleTreemapCenterPositionWrapper[]
}) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.UPDATE_LEAF_NODE_INITIAL_POSITION_LIST,
      payload: params
    });
  };
};

export const updateLeafNodePositionList = (params: {
  leafNodePositionList: MainViewTypes.LeafNodePosition[],
  bubbleTreemapEntityTypeCenterXYList: MainViewTypes.BubbleTreemapCenterPositionWrapper[]
}) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.UPDATE_LEAF_NODE_POSITION_LIST,
      payload: params
    });
  };
};

export const updateIsEntityTypeGraphFinished = (params: boolean) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.UPDATE_IS_ENTITY_TYPE_GRAPH_FINISHED,
      isfinished: params
    });
  };
};
export const updateIsEntityFieldGraphFinished = (params: boolean) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.UPDATE_IS_ENTITY_FIELD_GRAPH_FINISHED,
      isfinished: params
    });
  };
};
export const updateEntityTypeLayoutData = (layoutResult: any) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.UPDATE_ENTITY_TYPE_LAYOUT_DATA,
      payload: layoutResult,
    });
  };
};
export const updateEntityFieldGraph_NodeLinkData = (
  params: { nodes: MainViewTypes.EntityTypeNode[], links: MainViewTypes.EntityTypeLink[] }
) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.UPDATE_ENTITY_FIELD_GRAPH_NODE_LINK_DATA,
      entityFieldGraph_NodeLinkData: params
    });
  };
};
export const updateEntityFieldGraph_InputData = (params: any[]) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.UPDATE_ENTITY_FIELD_GRAPH_INPUT_DATA,
      entityFieldGraph_InputData: params
    });
  };
};

// UI request
export const isShowPredictionGraph = (params: boolean) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.IS_SHOW_PREDICTION_GRAPH,
      isShowPredictionGraph: params
    });
  };
};
export const isShowHistoricalGraph = (params: boolean) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.IS_SHOW_HISTORICAL_GRAPH,
      isShowHistoricalGraph: params
    });
  };
};
export const setQueryViewFolded = (params: boolean) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.SET_QUERY_VIEW_FOLDED,
      payload: params
    });
  };
};

export const clearCheckboxSelection = ((params: boolean) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.CLEAR_CHECKBOX_SELECTION,
      payload: params
    });
  };
});
export const cleanMainviewGraph = ((params: boolean) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.CLEAN_MAINVIEW_GRAPH,
      payload: params
    });
  };
});
export const setShowEntityFieldLevelGraph = ((params: boolean) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.SET_SHOW_ENTITY_FIELD_LEVEL_GRAPH,
      payload: params
    });
  };
});
export const setShowEntityTypeLevelGraph = ((params: boolean) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.SET_SHOW_ENTITY_TYPE_LEVEL_GRAPH,
      payload: params
    });
  };
});
export const setContextMenuVisibilityAndPosition = ((params: TooltipTypes.MainviewContextMenu) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.SET_CONTEXT_MENU_VISIBILITY_AND_POSITION,
      payload: params
    });
  };
});
export const onClickImpactFieldNode = (params: MainViewTypes.HighlightedImpactFieldNode) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.ONCLICK_IMPACT_FIELD_NODE,
      payload: params
    });
  };
};

export const updateHighlightedGrantFieldID = (param: string) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.UPDATE_HIGHLIGHTED_GRANT_FIELD_ID,
      payload: param,
    });
  };
};

export const onClickGrantFieldNode = (params: MainViewTypes.HighlightedGrantFieldNode) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.ONCLICK_GRANT_FIELD_NODE,
      payload: params
    });
  };
};
export const updateGrantFieldNodePosition = (param: {
  grantNodePositionList: MainViewTypes.GrantNodePosition[],
  isDrawGrantTypeNodeFinished: boolean,
}) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.UPDATE_GRANT_FIELD_NODE_POSITION,
      payload: param,
    });
  };
};
export const updateBundlingStrength = (param: number) => {
  return function (dispatch: Dispatch<Action>) {
    dispatch({
      type: ActionType.UPDATE_BUNDLING_STRENGTH,
      bundlingStrength: param,
    });
  };
};
export const updateTopKCitationFlow = (param: number) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.UPDATE_TOP_K_CITATION_FLOW,
      topKCitationFlow: param,
    });
  };
};
export const updateGrantGlyphType = (param: string) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.UPDATE_GRANT_GLYPH_TYPE,
      grantGlyphType: param,
    });
  };
};
export const updateImpactType = (param: string) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.UPDATE_IMPACT_TYPE,
      impactType: param,
    });
  };
};
export const updateCitationFlowType = (param: string) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.UPDATE_CITATION_FLOW_TYPE,
      citationFlowType: param,
    });
  };
};
export const updateImpactStatisticsTypeList = (param: string[]) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.UPDATE_IMPACT_STATISTICS_TYPE_LIST,
      impactStatisticsTypeList: param,
    });
  };
};

// Loading related
export const updateGrantViewLoading = (param: boolean) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.UPDATE_GRANT_VIEW_LOADING,
      isGrantViewLoading: param,
    });
  };
};

export const updatePIViewLoading = (param: boolean) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.UPDATE_PI_VIEW_LOADING,
      isPIViewLoading: param,
    });
  };
};

export const updateImpactEntityViewLoading = (param: boolean) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.UPDATE_IMPACT_ENTITY_VIEW_LOADING,
      isImpactEntityViewLoading: param,
    });
  };
};

export const updateImpactStatisticsViewLoading = (param: boolean) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.UPDATE_IMPACT_STATISRICS_VIEW_LOADING,
      isImpactStatisticsViewLoading: param,
    });
  };
};

export const updateMainViewLoading = (param: boolean) => {
  return (dispatch: Dispatch<Action>) => {
    dispatch({
      type: ActionType.UPDATE_MAIN_VIEW_LOADING,
      isMainViewLoading: param,
    });
  };
};
