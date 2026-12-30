import { ActionType } from '../../action-types';
import { Action } from '../../actions/index';
import produce from 'immer';

// Import interfaces & data
import { InteractionTypes, TooltipTypes, MainViewTypes } from '../../../types/data';
import { ImpactType, CitationFlowType, GrantGlyphType } from '../../../types/data.global';

// Default topic levels of the impact entities (Backend: `field_level_dict`)
export const DEFAULT_FIELD_LEVEL_RANGE: InteractionTypes.UIParamFieldLevelRangeDict = {  // Backend: `field_level_dict`
    'grant': ['L1'],  // L0-L1; in theory only one fixed level should be selected
    'paper': ['L0', 'L1'], // L0-L4
    'patent': ['L0', 'L1', 'L2'], // L0-L2
    'clinical_trial': ['L0', 'L1', 'L2', 'L3'],
    'newsfeed': ['L0', 'L1'], // 2-levels: 'Country', 'Outlet or Author'
    'policy': ['L0', 'L1', 'L2', 'L3'],
  };

interface InitialState {
  isShowPredictionGraph: boolean,
  isShowHistoricalGraph: boolean,

  highlightedGrantFieldID: string,
  isInitializeBubbleTreemapFinished: boolean,
  isOptimizedBubbleTreemapFinished: boolean,

  cleanMainviewGraph: boolean, // Whether the mainview graph element is clean (empty)
  isQueryViewFolded: boolean,

  // Main view
  mainviewGraphDivSize: { width: number, height: number },
  svgSize: { width: number, height: number },
  glyphStyle: MainViewTypes.GlyphStyle,
  grantTypeNodeTransformXY: {
    x: number,
    y: number,
  },
  sharedBubbleTreemapStyle: MainViewTypes.BubbleTreemapStyle,
  isShowLeafNode: boolean;
  contextMenuImpactEntity: string;
  isShowContextMenu: boolean;
  contextMenuPosition: { left: number, top: number };
  wordleEntity: { entity: string, fieldID: string };
  wordlePosition: { left: number; top: number };
  isShowWordle: boolean;
  selectedImpactEntityField: { [entity: string]: string };
  isShowHistoricalFlow: boolean;
  isShowPredictionFlow: boolean;
  clearCheckboxSelection: boolean;
  showEntityFieldLevelGraph: boolean,
  showEntityTypeLevelGraph: boolean,
  mainviewContextMenu: TooltipTypes.MainviewContextMenu;
  fieldLevelRange: InteractionTypes.UIParamFieldLevelRangeDict; // Corresponds to backend: `field_level_dict`
  fieldLevelRangeByMode: { [citationFlowType: string]: InteractionTypes.UIParamFieldLevelRangeDict };
  citationFlowType: string;
  impactType: string;
  impactStatisticsTypeList: string[];
  grantGlyphType: string;
  topKField: number;
  topKCitationFlow: number;
  bundlingStrength: number; // Beta of the hierarchical edge bundling: 0 (straight lines) to 1 (tight bundles)
  updatedImpactEntityType: string;
  entityTopicNodeDict: InteractionTypes.UIParamEntityTopicNodeDict;
}

const initialState: InitialState = {
  isShowHistoricalGraph: true,
  isShowPredictionGraph: false,
  highlightedGrantFieldID: 'all',
  sharedBubbleTreemapStyle: {
    x: 0,
    y: 0,
    radius: 0,
    padding: {
      outerPadding: 0,
      leafNodePadding: 0,
    },
    leafNodeSizeScaleType: 'pow',
    powParam: 0.6,
  },
  mainviewGraphDivSize: { width: 0, height: 0 },
  svgSize: { width: 0, height: 0 },
  glyphStyle: {
    svgR: 0,
    grantGlyphGroupR: 0, // Overall size of the grant type node
    glyphMaxR: 0, // Unified glyph size (not scaled by total_impact)
    nodePadding: 0,
    glyphRRangeRatio: { min: 0.4, max: 1 },
    minR_Ratio: { directImpact: 0.2, indirectImpact: 0.5 },
    RDifference_Ratio: { directImpact: 0.3, indirectImpact: 0.5 },  // Value range is within [minR_Ratio, minR_Ratio + RDifference_Ratio]
    collideStrength: 1,
  },
  grantTypeNodeTransformXY: {
    x: 0,
    y: 0,
  },
  isInitializeBubbleTreemapFinished: false,
  isOptimizedBubbleTreemapFinished: false,

  cleanMainviewGraph: false,
  isQueryViewFolded: false,
  isShowLeafNode: true,
  contextMenuImpactEntity: '',
  isShowContextMenu: false,
  contextMenuPosition: { left: 0, top: 0 },
  wordleEntity: { entity: '', fieldID: '' },
  wordlePosition: { left: 0, top: 0 },
  isShowWordle: false,
  selectedImpactEntityField: {},
  isShowHistoricalFlow: true,
  isShowPredictionFlow: false,
  clearCheckboxSelection: false,
  showEntityFieldLevelGraph: false,
  showEntityTypeLevelGraph: false,
  mainviewContextMenu: {
    showContextMenu: false,
    x: 0,
    y: 0,
  },
  fieldLevelRange: DEFAULT_FIELD_LEVEL_RANGE,  // Topic levels used by the main view now (= the current mode's levels)
  // Topic levels of each mode (Historical Facts / Investment Recommendation), customizable separately.
  // Both start from the default levels.
  fieldLevelRangeByMode: {
    [CitationFlowType.HISTORICAL]: DEFAULT_FIELD_LEVEL_RANGE,
    [CitationFlowType.PREDICTION]: DEFAULT_FIELD_LEVEL_RANGE,
  },
  citationFlowType: CitationFlowType.HISTORICAL,
  impactType: ImpactType.INDIRECT_IMPACT_FOLDED, // Indirect impact is selected by default
  topKField: 10,
  topKCitationFlow: 10,
  bundlingStrength: 0.9,
  impactStatisticsTypeList: ['patent', 'clinical_trial', 'policy'], // By default, select the three indirect impact types
  updatedImpactEntityType: '',
  grantGlyphType: GrantGlyphType.RCIGLYPH,
  entityTopicNodeDict: {
    'grant': 'all',
    'paper': 'all',
    'patent': 'all',
    'clinical_trial': 'all',
    'policy': 'all',
    'newsfeed': 'all',
  },
};

const reducer = produce((state: InitialState = initialState, action: Action) => {
  switch (action.type) {
    case ActionType.IS_SHOW_PREDICTION_GRAPH:
      state.isShowPredictionGraph = action.isShowPredictionGraph;
      break;
    case ActionType.IS_SHOW_HISTORICAL_GRAPH:
      state.isShowHistoricalGraph = action.isShowHistoricalGraph;
      break;
    case ActionType.UPDATE_HIGHLIGHTED_GRANT_FIELD_ID:
      state.highlightedGrantFieldID = action.payload;
      break;
    case ActionType.UPDATE_MAINVIEW_GRAPH_DIV_SIZE:
      // Update SVG size (the same as the parent div)
      state.mainviewGraphDivSize = action.payload;
      state.svgSize = action.payload;

      // Update `glyphStyle`
      const svgWidth = action.payload.width;
      const svgHeight = action.payload.height;
      state.glyphStyle.svgR = Math.min(svgWidth, svgHeight) / 2;
      state.glyphStyle.grantGlyphGroupR = state.glyphStyle.svgR * 0.35;
      state.glyphStyle.glyphMaxR = state.glyphStyle.svgR * 0.12;
      state.glyphStyle.nodePadding = state.glyphStyle.svgR * 0.01;
      // Keep other parameters unchanged

      // Update `grantTypeNodeTransformXY`
      state.grantTypeNodeTransformXY.x = svgWidth / 2;
      state.grantTypeNodeTransformXY.y = svgHeight / 2;

      // Update `sharedBubbleTreemapStyle`
      state.sharedBubbleTreemapStyle = {
        x: svgWidth / 2,
        y: svgHeight / 2,
        radius: 1550,
        padding: {
          outerPadding: 6,
          leafNodePadding: 28,
        },
        leafNodeSizeScaleType: 'pow',
        powParam: 0.6,
      };
      break;
    case ActionType.UPDATE_IS_INITIALIZE_BUBBLE_TREEMAP_FINISHED:
      state.isInitializeBubbleTreemapFinished = action.payload;
      break;
    case ActionType.UPDATE_IS_OPTIMIZED_BUBBLE_TREEMAP_FINISHED:
      state.isOptimizedBubbleTreemapFinished = action.payload;
      break;
    case ActionType.CLEAN_MAINVIEW_GRAPH:
      state.cleanMainviewGraph = action.payload;
      break;
    case ActionType.SET_QUERY_VIEW_FOLDED:
      state.isQueryViewFolded = action.payload;
      break;
    case ActionType.IS_SHOW_LEAF_NODE:
      state.isShowLeafNode = action.isShowLeafNode;
      break;
    case ActionType.UPDATE_FIELD_LEVEL_RANGE:
      // A level change applies to the current mode only
      state.fieldLevelRange = action.fieldLevelRange;
      state.fieldLevelRangeByMode[state.citationFlowType] = action.fieldLevelRange;
      break;
    case ActionType.UPDATE_CONTEXT_MENU_IMPACT_ENTITY:
      state.contextMenuImpactEntity = action.contextMenuImpactEntity;
      break;
    case ActionType.UPDATE_CONTEXT_MENU_POSITION:
      state.contextMenuPosition = action.contextMenuPosition;
      break;
    case ActionType.IS_SHOW_CONTEXT_MENU:
      state.isShowContextMenu = action.isShowContextMenu;
      break;
    case ActionType.UPDATE_WORDLE_ENTITY:
      state.wordleEntity = action.wordleEntity;
      break;
    case ActionType.UPDATE_WORDLE_POSITION:
      state.wordlePosition = action.wordlePosition;
      break;
    case ActionType.IS_SHOW_WORDLE:
      state.isShowWordle = action.isShowWordle;
      break;
    case ActionType.UPDATE_SELECTED_IMPACT_ENTITY_FIELD:
      state.selectedImpactEntityField = action.payload;
      break;
    case ActionType.IS_SHOW_PREDICTION_FLOW:
      state.isShowPredictionFlow = action.isShowPredictionFlow;
      break;
    case ActionType.IS_SHOW_HISTORICAL_FLOW:
      state.isShowHistoricalFlow = action.isShowHistoricalFlow;
      break;
    case ActionType.CLEAR_CHECKBOX_SELECTION:
      state.clearCheckboxSelection = action.payload;
      break;
    case ActionType.SET_SHOW_ENTITY_FIELD_LEVEL_GRAPH:
      state.showEntityFieldLevelGraph = action.payload;
      break;
    case ActionType.SET_SHOW_ENTITY_TYPE_LEVEL_GRAPH:
      state.showEntityTypeLevelGraph = action.payload;
      break;
    case ActionType.SET_CONTEXT_MENU_VISIBILITY_AND_POSITION:
      state.mainviewContextMenu = action.payload;
      break;
    case ActionType.UPDATE_TOP_K_CITATION_FLOW:
      state.topKCitationFlow = action.topKCitationFlow;
      break;
    case ActionType.UPDATE_BUNDLING_STRENGTH:
      state.bundlingStrength = action.bundlingStrength;
      break;
    case ActionType.UPDATE_TOP_K_FIELD:
      state.topKField = action.topKField;
      break;
    case ActionType.UPDATE_GRANT_GLYPH_TYPE:
      state.grantGlyphType = action.grantGlyphType;
      break;
    case ActionType.UPDATE_CITATION_FLOW_TYPE:
      state.citationFlowType = action.citationFlowType;
      {
        // Use the levels of the new mode. Keep the same object when the levels are equal, so that the
        // main view is NOT re-fetched (it re-fetches whenever `fieldLevelRange` changes)
        const modeFieldLevelRange = state.fieldLevelRangeByMode[action.citationFlowType];
        if (modeFieldLevelRange && JSON.stringify(modeFieldLevelRange) !== JSON.stringify(state.fieldLevelRange)) {
          state.fieldLevelRange = JSON.parse(JSON.stringify(modeFieldLevelRange));
        }
      }
      break;
    case ActionType.UPDATE_IMPACT_TYPE:
      state.impactType = action.impactType;
      break;
    case ActionType.UPDATE_IMPACT_STATISTICS_TYPE_LIST:
      state.impactStatisticsTypeList = action.impactStatisticsTypeList;
      break;
    default:
      break;
  }
  return state;
});

export default reducer;
