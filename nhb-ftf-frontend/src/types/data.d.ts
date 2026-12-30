export namespace TooltipTypes {
  interface TooltipPosition {
    left: number;
    top: number;
  }
  interface TooltipDataUnit {
    [attributeName: string]: any;
  }
  interface MainviewContextMenu {
    showContextMenu: boolean;
    x: number;
    y: number;
  }
}

export namespace VisualizationTypes {

  namespace RadarChartTypes {
    // RadarChart
    interface RadarChartConfig {
      w: number;
      h: number;
      margin: { top: number; right: number; bottom: number; left: number };
      levels: number;
      maxValue: number;
      labelFactor: number;
      wrapWidth: number;
      opacityArea: number;
      dotRadius: number;
      opacityCircles: number;
      strokeWidth: number;
      roundStrokes: boolean;
      showLabel: boolean;
      color: Record<string, string> | d3.ScaleOrdinal<string, string, never>;
      // Index signature
      [key: string]: any;
    }

    // Define an interface for the data point
    interface DataPoint {
        axis: string;
        value: number;
        attr: string;
    }

    interface DataList {
        attr: string;
        dataPointList: DataPoint[];
    }

    interface AxisValues {
      [key: string]: number[];
    }

    interface MaxAxisValues {
        [key: string]: number;
    }

    // Define the scalesDict type
    interface ScalesDict {
        [axis: string]: ScaleLinear<number, number>;
    }
  }

  namespace WordleTypes {
    interface Word {
      text: string;
      size: number;
      timeline: MainViewTypes.WordleTimelineDataUnit[];
      x?: number;
      y?: number;
      rotate?: number;
      height?: number;
      width?: number;
      color?: string;
    }

    interface CloudWord {
      text: string;
      size: number;
      x: number;
      y: number;
      rotate: number;
      height: number;
      width: number;
      color?: string;
      timeline: MainViewTypes.WordleTimelineDataUnit[];
    }
  }
}

export namespace InteractionTypes {
  interface UIParamFieldLevelRangeDict {  // Backend: `field_level_dict`
    'allEntity'?: string[];
    'grant': string[];
    'paper': string[];
    'patent': string[];
    'clinical_trial': string[];
    'policy': string[];
    'newsfeed': string[];
    [attributeName: string]: string[];
  }
  interface UIParamEntityTopicNodeDict {
    'grant': string,
    'paper': string,
    'patent': string,
    'clinical_trial': string,
    'policy': string,
    'newsfeed': string,
  }
}

export namespace QueryViewTypes {
  interface FunderOrganizationHierarchyUnit {
    funderGridID: string;
    funderName: string;
  }
  interface FunderOrganizationHierarchy {
    self: FunderOrganizationHierarchyUnit;
    childrenList: FunderOrganizationHierarchyUnit[]; //
  }
  interface QueryViewAPIParams {
    startYear: number[];
    endYear: number[];
    fundingUSD: number[];
    country: string;
    fundingAgency: FunderOrganizationHierarchyUnit;
    subInstitute: FunderOrganizationHierarchyUnit[];
  }
}

export namespace MainViewTypes {
  // Input data from backend

  // Glyph style
  interface BubbleTreemapStyle {
    x: number;
    y: number;
    radius: number;
    padding: {
      outerPadding: number;
      leafNodePadding: number;
    };
    leafNodeSizeScaleType: string;
    powParam: number;
  }
  interface SVGSize {
    width: number;
    height: number;
  }
  interface GrantTypeNodeTransformXY {
    x: number;
    y: number;
  }
  interface GlyphStyle {
    svgR: number,
    grantGlyphGroupR: number,
    glyphMaxR: number,
    nodePadding: number,
    glyphRRangeRatio: { min: number, max: number },
    minR_Ratio: { directImpact: number, indirectImpact: number },
    RDifference_Ratio: { directImpact: number, indirectImpact: number },
    collideStrength: number,
  }

  // Highlighted impact field node
  interface HighlightedImpactFieldNode {
    impactType: string;
    impactEntity: string;
    impactFieldID: string;
  }

  // Layout optimization params
  interface Circle {
    x: number;
    y: number;
    r: number;
  }
  interface MainViewLayoutOptimizationParams {
    Scale: number;
    CentersXY: {
      [key: string]: [number, number]; // The first element is x, the second is y
    };
  }

  // Prediction result
  interface PredictionEntityFieldIDUnit {
    field_id: string;
    num_grants: number;
    df_GrantField_numGrant_topK_prediction: {
      grant_field_id: string;
      num_grant: number;
    }[];
  };
  interface PredictionResult {
    direct_impact: {
      [impactEntityName: string]: PredictionEntityFieldIDUnit[]
    };
    indirect_impact: {
      [impactEntityName: string]: PredictionEntityFieldIDUnit[]
    };
    [key: string]: any;
  }
  interface PredictionResultDict {
    grant_id_list_subinstitution: PredictionResult,
    grant_id_list_all_institute: PredictionResult,
    prediction_info?: PredictionInfo, // Topic level and topic list of each prediction model
  }
  // Topic level and topics of each prediction model (from the backend, with the main view data)
  interface PredictionInfo {
    levels: { [impactEntity: string]: string | null }; // e.g. { policy: 'L1', ..., newsfeed: null }
    fields: { [impactType: string]: { [impactEntity: string]: string[] } }; // Topics with a prediction column
  }
  // All in one data dict
  interface MainViewDataDict {
    grantNodeGlyphData: MainViewTypes.GrantNodeGlyphDataUnit[], // State test data: mainviewGrantNodeData
    entityTypeGraphData: MainViewTypes.EntityTypeGraphData,
    entityFieldGraphData: any,
    predictionDataDict: MainViewTypes.PredictionResultDict,
    wordleData: MainViewTypes.TotalWordleData
  }
  // Entity field graph
  // Grant node glyph
  interface GrantNodeGlyphDataUnit {
    grant_field_code: number;
    grant_field_name: string;
    num_grant: number;
    funding_usd: number;
    RCI_num_paper: number;
    RCI_num_hit_paper: number;
    RCI_num_disruptive_paper: number;
    RCI_num_patent: number;
    RCI_num_clinical_trial: number;
    RCI_num_citing_patent: number;
    RCI_num_citing_clinical_trial: number;
    RCI_num_citing_policy: number;
    RCI_num_citing_newsfeed: number;
    tsne_x: number;
    tsne_y: number;
    num_paper: number;
    num_hit_paper: number;
    num_disruptive_paper: number;
    num_patent: number;
    num_clinical_trial: number;
    num_citing_patent: number;
    num_citing_clinical_trial: number;
    num_citing_policy: number;
    num_citing_newsfeed: number;
  }
  // Entity type graph
  interface EntityTypeLink {
    source: EntityTypeNode;
    target: EntityTypeNode;
    value: number;
  }
  interface EntityTypeNode {
    id: string;
    num_doc: number;
    group: string;

    x?: number;
    y?: number;
    fx?: number;
    fy?: number;
    radius?: number;

    children?: EntityFieldNode[];
  }
  interface EntityTypeGraphData {
    direct_impact: {
      nodes: EntityTypeNode[];
      links: EntityTypeLink[];
    },
    indirect_impact_folded: {
      nodes: EntityTypeNode[];
      links: EntityTypeLink[];
    },
    [key: string]: {
      nodes: EntityTypeNode[];
      links: EntityTypeLink[];
    },
  }
  interface Intersection {
    intersectionPoint: Vec2;
    circleIndex: number;
  }

  interface CitationFlowPathUnit {
    path: string; // Bundled around the source, for a click on a grant topic
    pathFromTarget: string; // Bundled around the target, for a click on an impact topic
    num_citation: any;
    source: any;
    target: any;
  }
  interface PredictionSearchResult {
    entity: string;
    fieldIDList: string[];
  }
  interface NodePosition {
    id: string;
    x: number;
    y: number;
    r: number;
    entity?: string;
    data: any;
  }

  interface LeafNodePosition {
    x: number;
    y: number;
    r: number;
    data: {
      name: string;
      value: number;
      entityType: string;
      ancestors: string[]; // Broader topics inside the impact type, for the edge bundling
    };
  }
  interface BubbleTreemapCenterPosition { // Geometric center of all nodes under one entity type
    x: number;
    y: number;
  }
  interface BubbleTreemapCenterPositionWrapper {
    entityType: string;
    center: BubbleTreemapCenterPosition,
  }
  interface BubbleTreemapGeometryGroup {
    entityType: string;
    center: BubbleTreemapCenterPosition;
    impactType: string;
    contourList_ImpactType_Data: any[];
    leafNodeList_ImpactType_Data: any[];
  }
  interface BubbleTreemapEntityTypeGroup {
    entityType: string;
    JSXElement: JSX.Element;
    center: BubbleTreemapCenterPosition;
    circumscribedRadius?: number;  // Minimum radius of circumscribed circle containing all nodes
    circumscribedCircle?: Circle;  // Smallest circle containing all nodes, relative to `center`
    bubbles?: Circle[];  // Leaf nodes, relative to `center`
  }
  interface HighlightedGrantFieldDataUnit {
    node_field_code: string | number;
    node_size: number;
  }
  interface HighlightedGrantFieldData {
    [entityName: string]: HighlightedGrantFieldDataUnit[];
  }
  interface HighlightedGrantFieldNode {
    grantFieldID: string;
    grantFieldName: string;
    impactType?: string;
  };
  interface GrantNodePosition {
    grant_field_code: string;
    grant_field_name?: string; // Not used
    x: number;
    y: number;
    radius: number;
  }
  interface ImpactSummaryViewData {
    [attrName: string]: {
      attrName: string;
      attrValue: number;
    };
  }

  // Graph data (entity-field level)
  interface EntityFieldNode {
    data: {
      name: string;
      entityType: string;
      value?: number;
    };
    x: number;
    y: number;
    r: number;
    depth: number; // Optional, based on your needs

    children?: EntityFieldNode[]; // Optional, adjust based on actual data structure
  }

  interface WordleTimelineDataUnit{
    time: string;
    value: number;
  }

  interface WordleWordValue  {
    word: string
    frequency: number;
    timeline: WordleTimelineDataUnit[];
  };

  interface EntityWordleDataUnit {
    fieldCode: string,
    fieldName: string,
    data: WordleWordValue[]
  }

  interface EntityWordleData{
    entityType: string
    wordleData: EntityWordleDataUnit[]
  }

  interface GrantWordleData{
    entityType: string
    wordleData: {
      data: {
        directImpact: {
          totalWordleData: EntityWordleDataUnit[],
        }
        indirectImpact: {
          totalWordleData: EntityWordleDataUnit[],
        }
      }
    }
  }

  interface TotalWordleData{
    grantHistoricalFlow: GrantWordleData
    grantPredictionFlow: GrantWordleData
    directImpact: EntityWordleData[]
    indirectImpact: EntityWordleData[]
    // `req_id` of the main view request: the "impact node x grant group" word clouds are fetched on demand with it
    nodeGroupWordleReqId?: string
  }

  // Query of one "impact node x grant group" word cloud (`/api/get_node_group_wordle`)
  interface NodeGroupWordleQuery {
    reqId: string,
    flow: 'historical' | 'predicted',
    impactType: 'direct' | 'indirect',
    entity: string,
    fieldCode: string, // Impact node
    grantGroup: string,
  }

  interface NodeGroupWordleResponse {
    status: 'ok' | 'empty' | 'expired' | 'error',
    wordle?: EntityWordleDataUnit,
  }

}

export namespace ResearcherOverviewTypes {
}

export namespace GrantViewTypes {
  // Barchart
  interface BarChartDataUnit {
    [attributeName: string]: number;
  }

  // Timeline
  interface TimelineDataUnit { // Data for each time point in each timeline row
    year: string;
    value: number;
  }
  interface TimelineEntity { // Data for each timeline row
      [attributeName: string]: TimelineDataUnit[];
  }

  // Scatterplot
  interface ScatterplotDataUnit {
    xValue: number;
    yValue: number;
    grantFieldCode: number;
    grantField: string;
    fundingAmount: number;
    paperPerDollar: number;
  }

  interface SelectedGrantTopicUnit {
    grantFieldCode: number;
    grantFieldName: string;
  }

  interface GrantViewPayload {
    funderBarChartData?: BarChartDataUnit[];
    funderTimelineData?: TimelineEntity[];
    fieldBarChartData: BarChartDataUnit[];
    fieldTimelineData: TimelineEntity[];
    scatterplotData: ScatterplotDataUnit[];
  }
}

export namespace PIViewTypes {
  // Donut chart
  interface DonutChartDataUnit {
    [attributeName: string]: number;
  }
  // Radar chart
  interface RadarChartDataUnit {
    [attributeName: string]: number;
  }
  interface RadarChartEntity {
    [attributeName: string]: RadarChartDataUnit[];
  }
  interface UniversityGridIDs {
    [key: string]: string; // This is the index signature
  }
  // PI card
  interface DemographicInfo {
    fullName: string;
    organizationName: string;
    gender: string;
    ethnicity: string;
    careerAge: number;
    weblink: string;
    isInSubInstitute: boolean;
    isFunded?: boolean; // Prediction PI list: PI of any grant in the current selection
  }
  interface SciSciIndex {
    hIndex: number;
    productivity: number;
    totalPublications: number;
    totalGrants: number;
    pScore: number;
  }
  interface PIStatisticsUnit {
    researcherID: string;
    demographicInfo: DemographicInfo;
    scisciIndex: SciSciIndex;
  }
  // One page of the PI card list (sorted and paginated in the backend)
  interface PICardListPayload {
    data: PIStatisticsUnit[];
    total: number;        // #PIs (after the university filter)
    fundedCount: number;  // #PIs funded by the current selection (prediction list; = total for the historical list)
  }

  interface SciSciMetricAreaChartData {
    hIndex: number[];
    productivity: number[];
  }

  interface PIViewPayload {
    genderDonutChartDataOuter: DonutChartDataUnit[];
    genderDonutChartDataInner: DonutChartDataUnit[];
    genderRadarChartData: RadarChartEntity[];
    careerAgeDonutChartDataOuter: DonutChartDataUnit[];
    careerAgeDonutChartDataInner: DonutChartDataUnit[];
    careerAgeRadarChartData: RadarChartEntity[];
    universityBarChartData: GrantViewTypes.BarChartDataUnit[],
    sciFieldBarChartData: GrantViewTypes.BarChartDataUnit[],
    scisciMetricAreaChartData: SciSciMetricAreaChartData
  }
}

export namespace ImpactViewTypes {
  // Area chart
  interface AreaChartDataUnit {
    [attributeName: string]: number[];
  }

  // Mean bar chart (Impact Type View): mean over all grants and over the selected grants
  interface MeanBarChartDataUnit {
    global: number;
    selected: number;
  }

  // Each metric is null when no grant is selected
  interface ImpactStatisticsViewPayload {
    numPaperMeanData: MeanBarChartDataUnit | null,
    numHitPaperMeanData: MeanBarChartDataUnit | null,
    numDisruptivePaperMeanData: MeanBarChartDataUnit | null,
    numPatentMeanData: MeanBarChartDataUnit | null,
    numClinicalTrialMeanData: MeanBarChartDataUnit | null,
    numCitingPatentMeanData: MeanBarChartDataUnit | null,
    numCitingClinicalTrialMeanData: MeanBarChartDataUnit | null,
    numCitingPolicyMeanData: MeanBarChartDataUnit | null,
    numCitingNewsfeedMeanData: MeanBarChartDataUnit | null,
  }

  interface ImpactEntityViewPayload {
    barchartData: GrantViewTypes.BarChartDataUnit[];
  }
}
