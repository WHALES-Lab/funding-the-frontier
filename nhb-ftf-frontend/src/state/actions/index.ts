import { GrantSelection } from '../../types/grantSelection';
import { ActionType } from '../action-types/index';

import {
  GrantViewTypes,
  ImpactViewTypes,
  PIViewTypes,
  MainViewTypes,
  TooltipTypes,
  InteractionTypes,
} from '../../types/data';

// Data related
interface UpdateBubbleTreemapGeometryGroup {
  type: ActionType.UPDATE_BUBBLE_TREEMAP_GEOMETRY_GROUP,
  bubbleTreemapGeometryGroup: MainViewTypes.BubbleTreemapGeometryGroup[],
}
interface UpdateBubbleTreemapCircumscribedRadiiDict {
  type: ActionType.UPDATE_BUBBLE_TREEMAP_CIRCUMSCRIBED_RADII_DICT,
  bubbleTreemapCircumscribedRadiiDict: {[key: string]: number},
}
interface UpdateLeafNodeSizeScaleForHighlightedGrantField {
  type: ActionType.UPDATE_LEAF_NODE_SIZE_SCALE_FOR_HIGHLIGHTED_GRANT_FIELD,
  leafNodeSizeScaleForHighlightedGrantField: any;
  leafNodeSizeScaleType: string;
}
interface UpdateLeafNodeSizeScale {
  type: ActionType.UPDATE_LEAF_NODE_SIZE_SCALE,
  leafNodeSizeScaleType: string;
  leafNodeSizeScale: any;
}
interface UpdatePredictionSearchResult {
  type: ActionType.UPDATE_PREDICTION_SEARCH_RESULT,
  predictionSearchResult: MainViewTypes.PredictionSearchResult
}
interface UpdateIsEntityTypeGraphFinished {
  type: ActionType.UPDATE_IS_ENTITY_TYPE_GRAPH_FINISHED,
  isfinished: boolean;
}
interface UpdateEntityTypeLayoutData {
  type: ActionType.UPDATE_ENTITY_TYPE_LAYOUT_DATA,
  payload: any; // Layout result structure
}
interface UpdateIsEntityFieldGraphFinished {
  type: ActionType.UPDATE_IS_ENTITY_FIELD_GRAPH_FINISHED,
  isfinished: boolean;
}
interface UpdateEntityFieldGraph_NodeLinkData {
  type: ActionType.UPDATE_ENTITY_FIELD_GRAPH_NODE_LINK_DATA,
  entityFieldGraph_NodeLinkData: {
    nodes: MainViewTypes.EntityTypeNode[],
    links: MainViewTypes.EntityTypeLink[]
  }
}
interface UpdateNodePositionList {
  type: ActionType.UPDATE_NODE_POSITION_LIST,
  nodePositionList: MainViewTypes.NodePosition[],
}
interface UpdateLeafNodeInitialPositionList {
  type: ActionType.UPDATE_LEAF_NODE_INITIAL_POSITION_LIST,
  payload: {
    leafNodePositionList: MainViewTypes.LeafNodePosition[],
    bubbleTreemapEntityTypeCenterXYList: MainViewTypes.BubbleTreemapCenterPositionWrapper[]
  }
}
interface UpdateLeafNodePositionList {
  type: ActionType.UPDATE_LEAF_NODE_POSITION_LIST,
  payload: {
    leafNodePositionList: MainViewTypes.LeafNodePosition[],
    bubbleTreemapEntityTypeCenterXYList: MainViewTypes.BubbleTreemapCenterPositionWrapper[]
  }
}
interface UpdateEntityFieldGraph_InputData {
  type: ActionType.UPDATE_ENTITY_FIELD_GRAPH_INPUT_DATA,
  entityFieldGraph_InputData: any[];
}
interface UpdateGrantFieldNodePosition {
  type: ActionType.UPDATE_GRANT_FIELD_NODE_POSITION;
  payload: {
    grantNodePositionList: MainViewTypes.GrantNodePosition[],
    isDrawGrantTypeNodeFinished: boolean,
  };
}

interface GetMainViewData {
  type: ActionType.GET_MAINVIEW_DATA;
  mainviewData: any;
}

interface GetMainViewImpactSummaryTableData {
  type: ActionType.GET_MAINVIEW_IMPACT_SUMMARY_TABLE_DATA;
  payload: MainViewTypes.ImpactSummaryViewData;
}

interface GetMainViewLayoutOptimizationParams {
  type: ActionType.GET_MAINVIEW_LAYOUT_OPTIMIZATION_PARAMS;
  payload: MainViewTypes.MainViewLayoutOptimizationParams;
}

interface IsOptimizingMainViewLayoutFinished {
  type: ActionType.IS_OPTIMIZING_MAINVIEW_LAYOUT_FINISHED;
  isOptimizingMainViewLayoutFinished: boolean;
}

interface GetGrantSelection {
  type: ActionType.GET_GRANT_SELECTION;
  payload: GrantSelection;
}

interface GetGrantSelectionUsingGrantField {
  type: ActionType.GET_GRANT_SELECTION_USING_GRANT_FIELD;
  payload: GrantSelection;
}

interface setSelectedGrantTopicList {
  type: ActionType.SET_SELECTED_GRANT_TOPIC_LIST;
  selectedGrantTopicList: GrantViewTypes.SelectedGrantTopicUnit[];
}

interface GetGrantViewData {
  type: ActionType.GET_GRANT_VIEW_DATA;
  payload: GrantViewTypes.GrantViewPayload;
}

interface GetGrantViewFieldSubviewData {
  type: ActionType.GET_GRANT_VIEW_FIELD_SUBVIEW_DATA;
  payload: GrantViewTypes.GrantViewPayload;
}

interface GetPIViewData {
  type: ActionType.GET_PI_VIEW_DATA;
  payload: PIViewTypes.PIViewPayload;
}

interface GetPIViewCardListData {
  type: ActionType.GET_PI_VIEW_CARD_LIST_DATA;
  payload: PIViewTypes.PICardListPayload;
}

interface getPIViewPredictedCardListData {
  type: ActionType.GET_PI_VIEW_PREDICTED_CARD_LIST_DATA;
  payload: PIViewTypes.PICardListPayload;
}

interface GetImpactStatisticsViewData {
  type: ActionType.GET_IMPACT_STATISTICS_VIEW_DATA;
  payload: ImpactViewTypes.ImpactStatisticsViewPayload;
}

interface updateImpactStatisticsTypeList {
  type: ActionType.UPDATE_IMPACT_STATISTICS_TYPE_LIST;
  impactStatisticsTypeList: string[];
}

interface getImpactEntityViewDirectPaperData {
  type: ActionType.GET_IMPACT_ENTITY_VIEW_DIRECT_PAPER_DATA;
  payload: ImpactViewTypes.ImpactEntityViewPayload;
}

interface getImpactEntityViewDirectPatentData {
  type: ActionType.GET_IMPACT_ENTITY_VIEW_DIRECT_PATENT_DATA;
  payload: ImpactViewTypes.ImpactEntityViewPayload;
}

interface getImpactEntityViewDirectClinicalTrialData {
  type: ActionType.GET_IMPACT_ENTITY_VIEW_DIRECT_CLINICAL_TRIAL_DATA;
  payload: ImpactViewTypes.ImpactEntityViewPayload;
}

interface getImpactEntityViewDirectClinicalTrialTypeData {
  type: ActionType.GET_IMPACT_ENTITY_VIEW_DIRECT_CLINICAL_TRIAL_TYPE_DATA;
  payload: ImpactViewTypes.ImpactEntityViewPayload;
}

interface getImpactEntityViewIndirectPatentData {
  type: ActionType.GET_IMPACT_ENTITY_VIEW_INDIRECT_PATENT_DATA;
  payload: ImpactViewTypes.ImpactEntityViewPayload;
}

interface getImpactEntityViewIndirectClinicalTrialData {
  type: ActionType.GET_IMPACT_ENTITY_VIEW_INDIRECT_CLINICAL_TRIAL_DATA;
  payload: ImpactViewTypes.ImpactEntityViewPayload;
}

interface getImpactEntityViewIndirectClinicalTrialTypeData {
  type: ActionType.GET_IMPACT_ENTITY_VIEW_INDIRECT_CLINICAL_TRIAL_TYPE_DATA;
  payload: ImpactViewTypes.ImpactEntityViewPayload;
}

interface getImpactEntityViewIndirectPolicyData {
  type: ActionType.GET_IMPACT_ENTITY_VIEW_INDIRECT_POLICY_DATA;
  payload: ImpactViewTypes.ImpactEntityViewPayload;
}

interface getImpactEntityViewIndirectPolicySourceCountryData {
  type: ActionType.GET_IMPACT_ENTITY_VIEW_INDIRECT_POLICY_SOURCE_COUNTRY_DATA;
  payload: ImpactViewTypes.ImpactEntityViewPayload;
}

interface getImpactEntityViewIndirectPolicySourceTitleData {
  type: ActionType.GET_IMPACT_ENTITY_VIEW_INDIRECT_POLICY_SOURCE_TITLE_DATA;
  payload: ImpactViewTypes.ImpactEntityViewPayload;
}

interface getImpactEntityViewIndirectNewsfeedData {
  type: ActionType.GET_IMPACT_ENTITY_VIEW_INDIRECT_NEWSFEED_DATA;
  payload: ImpactViewTypes.ImpactEntityViewPayload;
}

// UI related
interface IsShowPredictionGraph {
  type: ActionType.IS_SHOW_PREDICTION_GRAPH,
  isShowPredictionGraph: boolean
}
interface IsShowHistoricalGraph {
  type: ActionType.IS_SHOW_HISTORICAL_GRAPH,
  isShowHistoricalGraph: boolean
}
interface UpdateMainViewGraphDivSize {
  type: ActionType.UPDATE_MAINVIEW_GRAPH_DIV_SIZE;
  payload: { width: number, height: number };
}
interface UpdateIsInitializeBubbleTreemapFinished {
  type: ActionType.UPDATE_IS_INITIALIZE_BUBBLE_TREEMAP_FINISHED;
  payload: boolean;
}
interface UpdateIsOptimizedBubbleTreemapFinished {
  type: ActionType.UPDATE_IS_OPTIMIZED_BUBBLE_TREEMAP_FINISHED;
  payload: boolean;
}
interface CleanMainviewGraph {
  type: ActionType.CLEAN_MAINVIEW_GRAPH,
  payload: boolean
}
interface SetQueryViewFolded {
  type: ActionType.SET_QUERY_VIEW_FOLDED,
  payload: boolean
}
interface IsShowLeafNode {
  type: ActionType.IS_SHOW_LEAF_NODE,
  isShowLeafNode: boolean
}
interface UpdateFieldLevelRange {
  type: ActionType.UPDATE_FIELD_LEVEL_RANGE;
  fieldLevelRange: InteractionTypes.UIParamFieldLevelRangeDict;
}
interface UpdateContextMenuImpactEntity {
  type: ActionType.UPDATE_CONTEXT_MENU_IMPACT_ENTITY,
  contextMenuImpactEntity: string
}
interface UpdateContextMenuPosition {
  type: ActionType.UPDATE_CONTEXT_MENU_POSITION,
  contextMenuPosition: { left: number, top: number }
}
interface IsShowContextMenu {
  type: ActionType.IS_SHOW_CONTEXT_MENU,
  isShowContextMenu: boolean
}
interface UpdatePredictionGrants4PIView {
  type: ActionType.UPDATE_PREDICTION_GRANTS_4_PI_VIEW;
  predictedSelection: GrantSelection;
  predictedSelectionGlobal: GrantSelection;
}
interface UpdateWordleEntity {
  type: ActionType.UPDATE_WORDLE_ENTITY,
  wordleEntity: { entity: string, fieldID: string }
}
interface UpdateWordlePosition {
  type: ActionType.UPDATE_WORDLE_POSITION,
  wordlePosition: { left: number, top: number }
}
interface IsShowWordle {
  type: ActionType.IS_SHOW_WORDLE,
  isShowWordle: boolean
}
interface UpdateSelectedEntityField {
  type: ActionType.UPDATE_SELECTED_IMPACT_ENTITY_FIELD,
  payload: { [entity: string]: string }
}
interface IsShowPredictionFlow {
  type: ActionType.IS_SHOW_PREDICTION_FLOW,
  isShowPredictionFlow: boolean
}
interface IsShowHistoricalFlow {
  type: ActionType.IS_SHOW_HISTORICAL_FLOW,
  isShowHistoricalFlow: boolean
}
interface ClearCheckboxSelection {
  type: ActionType.CLEAR_CHECKBOX_SELECTION,
  payload: boolean,
}
interface SetShowEntityFieldLevelGraph {
  type: ActionType.SET_SHOW_ENTITY_FIELD_LEVEL_GRAPH,
  payload: boolean,
}
interface SetShowEntityTypeLevelGraph {
  type: ActionType.SET_SHOW_ENTITY_TYPE_LEVEL_GRAPH,
  payload: boolean,
}
interface SetContextMenuVisibilityAndPosition {
  type: ActionType.SET_CONTEXT_MENU_VISIBILITY_AND_POSITION,
  payload: TooltipTypes.MainviewContextMenu,
}
interface OnClickImpactFieldNode {
  type: ActionType.ONCLICK_IMPACT_FIELD_NODE;
  payload: MainViewTypes.HighlightedImpactFieldNode;
}
interface UpdateHighlightedGrantFieldID {
  type: ActionType.UPDATE_HIGHLIGHTED_GRANT_FIELD_ID;
  payload: string;
}
interface OnClickGrantFieldNode {
  type: ActionType.ONCLICK_GRANT_FIELD_NODE;
  payload: MainViewTypes.HighlightedGrantFieldNode;
}
interface updateTopKField {
  type: ActionType.UPDATE_TOP_K_FIELD;
  topKField: number;
}
interface updateBundlingStrength {
  type: ActionType.UPDATE_BUNDLING_STRENGTH;
  bundlingStrength: number;
}
interface updateTopKCitationFlow {
  type: ActionType.UPDATE_TOP_K_CITATION_FLOW;
  topKCitationFlow: number;
}
interface updateGrantGlyphType {
  type: ActionType.UPDATE_GRANT_GLYPH_TYPE;
  grantGlyphType: string;
}
interface UpdateImpactType {
  type: ActionType.UPDATE_IMPACT_TYPE;
  impactType: string;
}
interface UpdateCitationFlowType {
  type: ActionType.UPDATE_CITATION_FLOW_TYPE,
  citationFlowType: string,
}

// Loading related
interface UpdateMainViewLoadingLabelAction {
  type: ActionType.UPDATE_MAIN_VIEW_LOADING_LABEL;
  mainViewLoadingLabel: string;
}
interface updateGrantViewLoading {
  type: ActionType.UPDATE_GRANT_VIEW_LOADING;
  isGrantViewLoading: boolean;
}
interface updatePIViewLoading {
  type: ActionType.UPDATE_PI_VIEW_LOADING;
  isPIViewLoading: boolean;
}
interface updateImpactEntityViewLoading {
  type: ActionType.UPDATE_IMPACT_ENTITY_VIEW_LOADING;
  isImpactEntityViewLoading: boolean;
}
interface updateImpactStatisticsViewLoading {
  type: ActionType.UPDATE_IMPACT_STATISRICS_VIEW_LOADING;
  isImpactStatisticsViewLoading: boolean;
}
interface updateMainViewLoading {
  type: ActionType.UPDATE_MAIN_VIEW_LOADING;
  isMainViewLoading: boolean;
}

export type Action = IsShowLeafNode | UpdateFieldLevelRange | UpdateContextMenuImpactEntity | UpdateContextMenuPosition | IsShowContextMenu | UpdateLeafNodeSizeScale | UpdateLeafNodeSizeScaleForHighlightedGrantField | UpdatePredictionGrants4PIView | UpdateWordleEntity | UpdateWordlePosition | IsShowWordle | UpdateSelectedEntityField | IsShowPredictionFlow | IsShowHistoricalFlow | UpdatePredictionSearchResult | SetQueryViewFolded | IsOptimizingMainViewLayoutFinished | CleanMainviewGraph | UpdateMainViewGraphDivSize | UpdateHighlightedGrantFieldID | IsShowPredictionGraph | IsShowHistoricalGraph |
            SetContextMenuVisibilityAndPosition | SetShowEntityFieldLevelGraph | SetShowEntityTypeLevelGraph | ClearCheckboxSelection | UpdateBubbleTreemapCircumscribedRadiiDict | UpdateBubbleTreemapGeometryGroup | UpdateIsInitializeBubbleTreemapFinished | UpdateIsOptimizedBubbleTreemapFinished |
            UpdateNodePositionList | UpdateLeafNodePositionList | UpdateLeafNodeInitialPositionList | UpdateEntityFieldGraph_NodeLinkData | UpdateEntityFieldGraph_InputData | UpdateIsEntityFieldGraphFinished | UpdateIsEntityTypeGraphFinished | UpdateEntityTypeLayoutData |
            GetMainViewData | GetMainViewImpactSummaryTableData | GetMainViewLayoutOptimizationParams | UpdateGrantFieldNodePosition |
            GetGrantSelection | GetGrantSelectionUsingGrantField | setSelectedGrantTopicList | GetGrantViewData | GetGrantViewFieldSubviewData | GetPIViewData | GetPIViewCardListData | getPIViewPredictedCardListData | GetImpactStatisticsViewData | OnClickGrantFieldNode | OnClickImpactFieldNode |
            updateImpactStatisticsTypeList |
            UpdateCitationFlowType | UpdateImpactType | updateGrantGlyphType | updateTopKField | updateTopKCitationFlow | updateBundlingStrength |
            getImpactEntityViewDirectPaperData | getImpactEntityViewDirectPatentData | getImpactEntityViewDirectClinicalTrialData | getImpactEntityViewDirectClinicalTrialTypeData | getImpactEntityViewIndirectPatentData | getImpactEntityViewIndirectClinicalTrialData | getImpactEntityViewIndirectClinicalTrialTypeData | getImpactEntityViewIndirectPolicyData | getImpactEntityViewIndirectPolicySourceCountryData | getImpactEntityViewIndirectPolicySourceTitleData | getImpactEntityViewIndirectNewsfeedData |
            updateGrantViewLoading | updatePIViewLoading | updateImpactEntityViewLoading | updateImpactStatisticsViewLoading | updateMainViewLoading | UpdateMainViewLoadingLabelAction;
