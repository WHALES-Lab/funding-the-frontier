import { EMPTY_GRANT_SELECTION, GrantSelection } from '../../../types/grantSelection';
import { ActionType } from '../../action-types';
import { Action } from '../../actions/index';
import produce from 'immer';

import { GrantViewTypes, ImpactViewTypes, QueryViewTypes, PIViewTypes, MainViewTypes } from '../../../types/data';
import { ImpactType } from '../../../types/data.global';

interface InitialState {
  bubbleTreemapGeometryGroup: MainViewTypes.BubbleTreemapGeometryGroup[],
  bubbleTreemapCircumscribedRadiiDict: {[key: string]: number},
  isOptimizingMainViewLayoutFinished: boolean;
  mainviewLayoutOptimizationParams: MainViewTypes.MainViewLayoutOptimizationParams;
  leafNodeSizeScale: any;
  leafNodeSizeScale_ForHighlightedGrantField: any;
  leafNodeSizeScaleType: string;
  startYear: number[];
  endYear: number[];
  fundingUSD: number[];
  country: string;
  fundingAgency: QueryViewTypes.FunderOrganizationHierarchyUnit;
  subInsitute: QueryViewTypes.FunderOrganizationHierarchyUnit;
  grantSelection: GrantSelection;
  // Grant View
  grantViewScatterplotSelection: GrantSelection;
  grantViewFunderBarChartData: GrantViewTypes.BarChartDataUnit[];
  grantViewFunderTimelineData: GrantViewTypes.TimelineEntity[];
  grantViewFieldBarChartData: GrantViewTypes.BarChartDataUnit[];
  grantViewFieldTimelineData: GrantViewTypes.TimelineEntity[];
  grantViewScatterChartData: GrantViewTypes.ScatterplotDataUnit[];
  selectedGrantTopicList: GrantViewTypes.SelectedGrantTopicUnit[];
  // PI View
  piViewGenderDonutChartDataOuter: PIViewTypes.DonutChartDataUnit[];
  piViewGenderDonutChartDataInner: PIViewTypes.DonutChartDataUnit[];
  piViewGenderRadarChartData: PIViewTypes.RadarChartEntity[];
  piViewCareerAgeDonutChartDataOuter: PIViewTypes.DonutChartDataUnit[];
  piViewCareerAgeDonutChartDataInner: PIViewTypes.DonutChartDataUnit[];
  piViewCareerAgeRadarChartData: PIViewTypes.RadarChartEntity[];
  piViewUniversityBarChartData: GrantViewTypes.BarChartDataUnit[];
  piViewSciFieldBarChartData: GrantViewTypes.BarChartDataUnit[];
  piViewHIndexAreaChartData: ImpactViewTypes.AreaChartDataUnit[];
  piViewProductivityAreaChartData: ImpactViewTypes.AreaChartDataUnit[];
  piViewCardListData: PIViewTypes.PIStatisticsUnit[];
  piViewCardListTotal: number;
  piViewPredictedCardListData: PIViewTypes.PIStatisticsUnit[];
  piViewPredictedCardListTotal: number;
  piViewPredictedCardListFundedCount: number;
  // Impact Type View
  impactStatViewNumOfPaperData: ImpactViewTypes.MeanBarChartDataUnit | null;
  impactStatViewNumOfHitPaperData: ImpactViewTypes.MeanBarChartDataUnit | null;
  impactStatViewNumOfDisruptivePaperData: ImpactViewTypes.MeanBarChartDataUnit | null;
  impactStatViewNumOfPatentData: ImpactViewTypes.MeanBarChartDataUnit | null;
  impactStatViewNumOfClinicalTrialData: ImpactViewTypes.MeanBarChartDataUnit | null;
  impactStatViewNumOfCitingPatentData: ImpactViewTypes.MeanBarChartDataUnit | null;
  impactStatViewNumOfCitingClinicalTrialData: ImpactViewTypes.MeanBarChartDataUnit | null;
  impactStatViewNumOfCitingPolicyData: ImpactViewTypes.MeanBarChartDataUnit | null;
  impactStatViewNumOfCitingNewsfeedData: ImpactViewTypes.MeanBarChartDataUnit | null;
  // Impact Entity View
  impactEntityPaperDirectData: GrantViewTypes.BarChartDataUnit[];
  impactEntityPatentDirectData: GrantViewTypes.BarChartDataUnit[];
  impactEntityClinicalTrialPhaseDirectData: GrantViewTypes.BarChartDataUnit[];
  impactEntityClinicalTrialTypeDirectData: GrantViewTypes.BarChartDataUnit[];
  impactEntityPatentIndirectData: GrantViewTypes.BarChartDataUnit[];
  impactEntityClinicalTrialPhaseIndirectData: GrantViewTypes.BarChartDataUnit[];
  impactEntityClinicalTrialTypeIndirectData: GrantViewTypes.BarChartDataUnit[];
  impactEntityPolicyIndirectData: GrantViewTypes.BarChartDataUnit[];
  impactEntityPolicySourceCountryIndirectData: GrantViewTypes.BarChartDataUnit[];
  impactEntityPolicySourceTitleIndirectData: GrantViewTypes.BarChartDataUnit[];
  impactEntityNewsfeedIndirectData: GrantViewTypes.BarChartDataUnit[];


  predictedSelection: GrantSelection;
  predictedSelectionGlobal: GrantSelection;
  predictionSearchResult: MainViewTypes.PredictionSearchResult;
  nodePositionList: MainViewTypes.NodePosition[];
  leafNodePosition_InitialCenter: {
    leafNodePositionList: MainViewTypes.LeafNodePosition[];
    bubbleTreemapEntityTypeCenterXYList: MainViewTypes.BubbleTreemapCenterPositionWrapper[];
  };
  leafNodePosition_BubbleCenter: {
    leafNodePositionList: MainViewTypes.LeafNodePosition[];
    bubbleTreemapEntityTypeCenterXYList: MainViewTypes.BubbleTreemapCenterPositionWrapper[];
  };

  isEntityFieldGraphFinished: boolean;
  isEntityTypeGraphFinished: boolean;
  isDrawGrantTypeNodeFinished: boolean;
  entityTypeLayoutData: any;

  entityFieldGraph_InputData: any[];
  entityFieldGraph_NodeLinkData: {
    nodes: MainViewTypes.EntityTypeNode[],
    links: MainViewTypes.EntityTypeLink[]
  };
  mainviewDataDict: MainViewTypes.MainViewDataDict;
  highlightedImpactFieldNode: MainViewTypes.HighlightedImpactFieldNode;
  highlightedGrantFieldNode: MainViewTypes.HighlightedGrantFieldNode;
  highlightedGrantFieldData: MainViewTypes.HighlightedGrantFieldData;
  grantNodePositionList: MainViewTypes.GrantNodePosition[];

  mainviewImpactSummaryTableData: MainViewTypes.ImpactSummaryViewData;

  // Loading related
  mainViewLoadingLabel: string,
  isGrantViewLoading: boolean,
  isPIViewLoading: boolean,
  isImpactEntityViewLoading: boolean,
  isImpactStatisticsViewLoading: boolean,
  isMainViewLoading: boolean,
}

const initialState: InitialState = {
  bubbleTreemapGeometryGroup: [],
  bubbleTreemapCircumscribedRadiiDict: {},
  isOptimizingMainViewLayoutFinished: false,
  mainviewLayoutOptimizationParams: {
    Scale: 0,
    CentersXY: {},
  },
  leafNodeSizeScaleType: 'linear',
  leafNodeSizeScale: 0,
  leafNodeSizeScale_ForHighlightedGrantField: 0,
  startYear: [2000, 2020],
  endYear: [2000, 2020],
  fundingUSD: [0, 4000000000],
  country: '',
  fundingAgency: { funderGridID: '', funderName: '' },
  subInsitute: { funderGridID: '', funderName: '' },
  grantSelection: EMPTY_GRANT_SELECTION,
  grantViewScatterplotSelection: EMPTY_GRANT_SELECTION,
  grantViewFunderBarChartData: [],
  grantViewFunderTimelineData: [],
  grantViewFieldBarChartData: [],
  grantViewFieldTimelineData: [],
  grantViewScatterChartData: [],
  selectedGrantTopicList: [],

  piViewGenderDonutChartDataOuter: [
    {
      'Male': 1
    },
    {
      'Female': 1
    }
  ],
  piViewGenderDonutChartDataInner: [
    {
      'Male': 1
    },
    {
      'Female': 1
    }
  ],
  piViewGenderRadarChartData: [
    {
      'Male': [
        { 'avg_paper': 0.0, 'avg_patent': 0.0, 'avg_trial': 0.0, 'avg_paper_citation': 0.0, 'avg_patent_citation': 0.0, 'avg_p0licy_citation': 0.0, 'avg_trial_citation': 0.0, 'avg_news_citation': 0.0 }
      ],
      'Female': [
        { 'avg_paper': 0.0, 'avg_patent': 0.0, 'avg_trial': 0.0, 'avg_paper_citation': 0.0, 'avg_patent_citation': 0.0, 'avg_p0licy_citation': 0.0, 'avg_trial_citation': 0.0, 'avg_news_citation': 0.0 }
      ]
    }
  ],
  piViewCareerAgeDonutChartDataOuter: [
    {
      'Senior': 1
    },
    {
      'Middle': 1
    },
    {
      'Junior': 1
    }
  ],
  piViewCareerAgeDonutChartDataInner: [
    {
      'Senior': 1
    },
    {
      'Middle': 1
    },
    {
      'Junior': 1
    }
  ],
  piViewCareerAgeRadarChartData: [
    {
      'Senior': [
        { 'avg_paper': 0.0, 'avg_patent': 0.0, 'avg_trial': 0.0, 'avg_paper_citation': 0.0, 'avg_patent_citation': 0.0, 'avg_p0licy_citation': 0.0, 'avg_trial_citation': 0.0, 'avg_news_citation': 0.0 }
      ],
      'Middle': [
        { 'avg_paper': 0.0, 'avg_patent': 0.0, 'avg_trial': 0.0, 'avg_paper_citation': 0.0, 'avg_patent_citation': 0.0, 'avg_p0licy_citation': 0.0, 'avg_trial_citation': 0.0, 'avg_news_citation': 0.0 }
      ],
      'Junior': [
        { 'avg_paper': 0.0, 'avg_patent': 0.0, 'avg_trial': 0.0, 'avg_paper_citation': 0.0, 'avg_patent_citation': 0.0, 'avg_p0licy_citation': 0.0, 'avg_trial_citation': 0.0, 'avg_news_citation': 0.0 }
      ]
    }
  ],
  piViewUniversityBarChartData: [],
  piViewSciFieldBarChartData: [],
  piViewHIndexAreaChartData: [],
  piViewProductivityAreaChartData: [],
  piViewCardListData: [],
  piViewCardListTotal: 0,
  piViewPredictedCardListData: [],
  piViewPredictedCardListTotal: 0,
  piViewPredictedCardListFundedCount: 0,

  impactStatViewNumOfPaperData: null,
  impactStatViewNumOfHitPaperData: null,
  impactStatViewNumOfDisruptivePaperData: null,
  impactStatViewNumOfPatentData: null,
  impactStatViewNumOfClinicalTrialData: null,
  impactStatViewNumOfCitingPatentData: null,
  impactStatViewNumOfCitingClinicalTrialData: null,
  impactStatViewNumOfCitingPolicyData: null,
  impactStatViewNumOfCitingNewsfeedData: null,

  impactEntityPaperDirectData: [],
  impactEntityPatentDirectData: [],
  impactEntityClinicalTrialPhaseDirectData: [],
  impactEntityClinicalTrialTypeDirectData: [],
  impactEntityPatentIndirectData: [],
  impactEntityClinicalTrialPhaseIndirectData: [],
  impactEntityClinicalTrialTypeIndirectData: [],
  impactEntityPolicyIndirectData: [],
  impactEntityPolicySourceCountryIndirectData: [],
  impactEntityPolicySourceTitleIndirectData: [],
  impactEntityNewsfeedIndirectData: [],


  predictedSelection: EMPTY_GRANT_SELECTION,
  predictedSelectionGlobal: EMPTY_GRANT_SELECTION,
  predictionSearchResult: {
    entity: '',
    fieldIDList: [],
  },
  nodePositionList: [],
  leafNodePosition_InitialCenter: {
    leafNodePositionList: [],
    bubbleTreemapEntityTypeCenterXYList: [],
  },
  leafNodePosition_BubbleCenter: {
    leafNodePositionList: [],
    bubbleTreemapEntityTypeCenterXYList: [],
  },
  isEntityFieldGraphFinished: false,
  entityTypeLayoutData: null,
  entityFieldGraph_InputData: [],
  entityFieldGraph_NodeLinkData: {
    nodes: [],
    links: [],
  },
  mainviewDataDict: {
    grantNodeGlyphData: [], // State test data: mainviewGrantNodeData
    entityTypeGraphData: {
      direct_impact: {
        nodes: [],
        links: [],
      },
      indirect_impact_folded: {
        nodes: [],
        links: [],
      },
    } as MainViewTypes.EntityTypeGraphData,
    entityFieldGraphData: {},
    predictionDataDict: {} as MainViewTypes.PredictionResultDict,
    wordleData: {
      grantHistoricalFlow: {} as MainViewTypes.GrantWordleData,
      grantPredictionFlow: {} as MainViewTypes.GrantWordleData,
      directImpact: [],
      indirectImpact: [],
    },
  },
  highlightedImpactFieldNode: {
    impactType: ImpactType.DIRECT_IMPACT,
    impactEntity: '',
    impactFieldID: '',
  },
  highlightedGrantFieldNode: {
    grantFieldID: '',
    grantFieldName: '',
    impactType: ImpactType.DIRECT_IMPACT,
  },
  highlightedGrantFieldData: {},
  grantNodePositionList: [],
  isDrawGrantTypeNodeFinished: false,
  isEntityTypeGraphFinished: false,

  mainviewImpactSummaryTableData: {
    fundingAmount: { attrName: 'Funding Amount', attrValue: 0 },
    numGrant: { attrName: 'Num of Grants', attrValue: 0 },
    numPaper: { attrName: 'Paper', attrValue: 0 },
    numPatent: { attrName: 'Patent', attrValue: 0 },
    numClinicalTrial: { attrName: 'Clinical Trial', attrValue: 0 },
    numCitingPaper: { attrName: 'Paper Citation', attrValue: 0 },
    numCitingPatent: { attrName: 'Patent Citation', attrValue: 0 },
    numCitingClinicalTrial: { attrName: 'Clinical Trial Citation', attrValue: 0 },
    numCitingPolicy: { attrName: 'Policy Citation', attrValue: 0 },
    numCitingNews: { attrName: 'Newsfeed Citation', attrValue: 0 },
  },

  // Loading related
  mainViewLoadingLabel: 'Loading...',
  isGrantViewLoading: false,
  isPIViewLoading: false,
  isImpactEntityViewLoading: false,
  isImpactStatisticsViewLoading: false,
  isMainViewLoading: false,
};

const reducer = produce((state: InitialState = initialState, action: Action) => {
  switch (action.type) {
    case ActionType.ONCLICK_IMPACT_FIELD_NODE:
      state.highlightedImpactFieldNode = action.payload;
      break;
    case ActionType.UPDATE_LEAF_NODE_SIZE_SCALE_FOR_HIGHLIGHTED_GRANT_FIELD:
      state.leafNodeSizeScale_ForHighlightedGrantField = action.leafNodeSizeScaleForHighlightedGrantField;
      state.leafNodeSizeScaleType = action.leafNodeSizeScaleType;
      break;
    case ActionType.UPDATE_BUBBLE_TREEMAP_GEOMETRY_GROUP:
      state.bubbleTreemapGeometryGroup = action.bubbleTreemapGeometryGroup;
      break;
    case ActionType.UPDATE_BUBBLE_TREEMAP_CIRCUMSCRIBED_RADII_DICT:
      state.bubbleTreemapCircumscribedRadiiDict = action.bubbleTreemapCircumscribedRadiiDict;
      break;
    case ActionType.IS_OPTIMIZING_MAINVIEW_LAYOUT_FINISHED:
      state.isOptimizingMainViewLayoutFinished = action.isOptimizingMainViewLayoutFinished;
      break;
    case ActionType.GET_MAINVIEW_LAYOUT_OPTIMIZATION_PARAMS:
      state.mainviewLayoutOptimizationParams = action.payload;
      break;
    case ActionType.UPDATE_LEAF_NODE_SIZE_SCALE:
      state.leafNodeSizeScale = action.leafNodeSizeScale;
      state.leafNodeSizeScaleType = action.leafNodeSizeScaleType;
      break;
    case ActionType.UPDATE_PREDICTION_GRANTS_4_PI_VIEW:
      state.predictedSelection = action.predictedSelection;
      state.predictedSelectionGlobal = action.predictedSelectionGlobal;
      break;
    case ActionType.UPDATE_PREDICTION_SEARCH_RESULT:
      state.predictionSearchResult = action.predictionSearchResult;
      break;
    case ActionType.GET_GRANT_SELECTION:
      state.grantSelection = action.payload;
      state.grantViewScatterplotSelection = action.payload;
      state.selectedGrantTopicList = []; // The fields picked in the Grant View belong to the previous query
      break;
    case ActionType.GET_GRANT_SELECTION_USING_GRANT_FIELD:
      state.grantSelection = action.payload;
      break;
    case ActionType.SET_SELECTED_GRANT_TOPIC_LIST:
      state.selectedGrantTopicList = action.selectedGrantTopicList;
      break;
    case ActionType.GET_GRANT_VIEW_DATA:
      state.grantViewFieldBarChartData = action.payload.fieldBarChartData;
      state.grantViewFieldTimelineData = action.payload.fieldTimelineData;
      state.grantViewScatterChartData = action.payload.scatterplotData;
      break;
    case ActionType.GET_PI_VIEW_DATA:
      state.piViewGenderDonutChartDataOuter = action.payload.genderDonutChartDataOuter;
      state.piViewGenderDonutChartDataInner = action.payload.genderDonutChartDataInner;
      state.piViewGenderRadarChartData = action.payload.genderRadarChartData;
      state.piViewCareerAgeDonutChartDataOuter = action.payload.careerAgeDonutChartDataOuter;
      state.piViewCareerAgeDonutChartDataInner = action.payload.careerAgeDonutChartDataInner;
      state.piViewCareerAgeRadarChartData = action.payload.careerAgeRadarChartData;
      state.piViewUniversityBarChartData = action.payload.universityBarChartData;
      state.piViewSciFieldBarChartData = action.payload.sciFieldBarChartData;
      state.piViewHIndexAreaChartData = [{ 'hIndex': action.payload.scisciMetricAreaChartData.hIndex }];
      state.piViewProductivityAreaChartData = [{ 'productivity': action.payload.scisciMetricAreaChartData.productivity }];
      break;
    case ActionType.GET_PI_VIEW_CARD_LIST_DATA:
      state.piViewCardListData = action.payload.data;
      state.piViewCardListTotal = action.payload.total;
      break;
    case ActionType.GET_PI_VIEW_PREDICTED_CARD_LIST_DATA:
      state.piViewPredictedCardListData = action.payload.data;
      state.piViewPredictedCardListTotal = action.payload.total;
      state.piViewPredictedCardListFundedCount = action.payload.fundedCount;
      break;
    case ActionType.GET_IMPACT_STATISTICS_VIEW_DATA:
      state.impactStatViewNumOfPaperData = action.payload.numPaperMeanData;
      state.impactStatViewNumOfHitPaperData = action.payload.numHitPaperMeanData;
      state.impactStatViewNumOfDisruptivePaperData = action.payload.numDisruptivePaperMeanData;
      state.impactStatViewNumOfPatentData = action.payload.numPatentMeanData;
      state.impactStatViewNumOfClinicalTrialData = action.payload.numClinicalTrialMeanData;
      state.impactStatViewNumOfCitingPatentData = action.payload.numCitingPatentMeanData;
      state.impactStatViewNumOfCitingClinicalTrialData = action.payload.numCitingClinicalTrialMeanData;
      state.impactStatViewNumOfCitingPolicyData = action.payload.numCitingPolicyMeanData;
      state.impactStatViewNumOfCitingNewsfeedData = action.payload.numCitingNewsfeedMeanData;
      break;
    case ActionType.GET_IMPACT_ENTITY_VIEW_DIRECT_PAPER_DATA:
      state.impactEntityPaperDirectData = action.payload.barchartData;
      break;
    case ActionType.GET_IMPACT_ENTITY_VIEW_DIRECT_PATENT_DATA:
      state.impactEntityPatentDirectData = action.payload.barchartData;
      break;
    case ActionType.GET_IMPACT_ENTITY_VIEW_DIRECT_CLINICAL_TRIAL_DATA:
      state.impactEntityClinicalTrialPhaseDirectData = action.payload.barchartData;
      break;
    case ActionType.GET_IMPACT_ENTITY_VIEW_DIRECT_CLINICAL_TRIAL_TYPE_DATA:
      state.impactEntityClinicalTrialTypeDirectData = action.payload.barchartData;
      break;
    case ActionType.GET_IMPACT_ENTITY_VIEW_INDIRECT_PATENT_DATA:
      state.impactEntityPatentIndirectData = action.payload.barchartData;
      break;
    case ActionType.GET_IMPACT_ENTITY_VIEW_INDIRECT_CLINICAL_TRIAL_DATA:
      state.impactEntityClinicalTrialPhaseIndirectData = action.payload.barchartData;
      break;
    case ActionType.GET_IMPACT_ENTITY_VIEW_INDIRECT_CLINICAL_TRIAL_TYPE_DATA:
      state.impactEntityClinicalTrialTypeIndirectData = action.payload.barchartData;
      break;
    case ActionType.GET_IMPACT_ENTITY_VIEW_INDIRECT_POLICY_DATA:
      state.impactEntityPolicyIndirectData = action.payload.barchartData;
      break;
    case ActionType.GET_IMPACT_ENTITY_VIEW_INDIRECT_POLICY_SOURCE_COUNTRY_DATA:
      state.impactEntityPolicySourceCountryIndirectData = action.payload.barchartData;
      break;
    case ActionType.GET_IMPACT_ENTITY_VIEW_INDIRECT_POLICY_SOURCE_TITLE_DATA:
      state.impactEntityPolicySourceTitleIndirectData = action.payload.barchartData;
      break;
    case ActionType.GET_IMPACT_ENTITY_VIEW_INDIRECT_NEWSFEED_DATA:
      state.impactEntityNewsfeedIndirectData = action.payload.barchartData;
      break;
    case ActionType.UPDATE_NODE_POSITION_LIST:
      state.nodePositionList = action.nodePositionList;
      break;
    case ActionType.UPDATE_LEAF_NODE_INITIAL_POSITION_LIST:
      state.leafNodePosition_InitialCenter = action.payload;
      break;
    case ActionType.UPDATE_LEAF_NODE_POSITION_LIST:
      state.leafNodePosition_BubbleCenter = action.payload;
      break;
    case ActionType.UPDATE_ENTITY_FIELD_GRAPH_NODE_LINK_DATA:
      state.entityFieldGraph_NodeLinkData = action.entityFieldGraph_NodeLinkData;
      break;
    case ActionType.UPDATE_IS_ENTITY_FIELD_GRAPH_FINISHED:
      state.isEntityFieldGraphFinished = action.isfinished;
      break;
    case ActionType.UPDATE_IS_ENTITY_TYPE_GRAPH_FINISHED:
      state.isEntityTypeGraphFinished = action.isfinished;
      break;
    case ActionType.UPDATE_ENTITY_TYPE_LAYOUT_DATA:
      state.entityTypeLayoutData = action.payload;
      break;
    case ActionType.UPDATE_ENTITY_FIELD_GRAPH_INPUT_DATA:
      state.entityFieldGraph_InputData = action.entityFieldGraph_InputData;
      break;
    case ActionType.GET_MAINVIEW_DATA:
      state.mainviewDataDict = action.mainviewData;
      break;
    case ActionType.UPDATE_GRANT_FIELD_NODE_POSITION:
      state.grantNodePositionList = action.payload.grantNodePositionList;
      state.isDrawGrantTypeNodeFinished = action.payload.isDrawGrantTypeNodeFinished;
      break;
    case ActionType.ONCLICK_GRANT_FIELD_NODE:
      state.highlightedGrantFieldNode = action.payload;
      const grantFieldID = action.payload.grantFieldID;
      const impactType = action.payload.impactType;

      if (grantFieldID === '') {
        state.highlightedGrantFieldData = {};
      } else {
        // Fetch data
        let grantFieldDataList: any[] = [];
        if (impactType === ImpactType.DIRECT_IMPACT) {
          grantFieldDataList = state.mainviewDataDict.entityFieldGraphData[impactType]['grant_field_level_data']['node'];
        } else if (impactType === ImpactType.INDIRECT_IMPACT_FOLDED) {
          grantFieldDataList = state.mainviewDataDict.entityFieldGraphData['indirect_impact']['grant_field_level_data']['node'];
        }

        // Filter data
        const highlightedGrantFieldData = grantFieldDataList.filter((grantFieldData: any) => {
          return String(grantFieldData.grant_field_code) === grantFieldID;
        });
        if (highlightedGrantFieldData.length === 1) {
          state.highlightedGrantFieldData = highlightedGrantFieldData[0].impact_entity_node_size_list;
        }
      }
      break;
    case ActionType.GET_MAINVIEW_IMPACT_SUMMARY_TABLE_DATA:
      state.mainviewImpactSummaryTableData = action.payload;
      break;

    // Loading related
    case ActionType.UPDATE_MAIN_VIEW_LOADING_LABEL:
      state.mainViewLoadingLabel = action.mainViewLoadingLabel;
      break;
    case ActionType.UPDATE_MAIN_VIEW_LOADING:
      state.isMainViewLoading = action.isMainViewLoading;
      break;
    case ActionType.UPDATE_GRANT_VIEW_LOADING:
      state.isGrantViewLoading = action.isGrantViewLoading;
      break;
    case ActionType.UPDATE_PI_VIEW_LOADING:
      state.isPIViewLoading = action.isPIViewLoading;
      break;
    case ActionType.UPDATE_IMPACT_ENTITY_VIEW_LOADING:
      state.isImpactEntityViewLoading = action.isImpactEntityViewLoading;
      break;
    case ActionType.UPDATE_IMPACT_STATISRICS_VIEW_LOADING:
      state.isImpactStatisticsViewLoading = action.isImpactStatisticsViewLoading;
      break;
    default:
      break;
  }
  return state;
  });

export default reducer;
