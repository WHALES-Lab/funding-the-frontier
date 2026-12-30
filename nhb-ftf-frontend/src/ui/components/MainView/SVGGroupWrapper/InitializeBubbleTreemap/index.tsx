import { GrantSelection } from '../../../../../types/grantSelection';
import { FunctionComponent as FC, useRef, useState, useEffect, useMemo, useCallback } from 'react';
import { useSelector, useDispatch } from 'react-redux'; // To call action creators
import { bindActionCreators } from 'redux';
import { switchTopicLevel } from '../../switchTopicLevel';
import {
  checkPredictionTopic,
  confirmSwitchToPredictionLevel,
  showTopicNotCoveredNote,
  showNewsfeedPredictionNote,
} from '../predictionTopicCheck';
import { State, actionCreators } from '../../../../../state';
import './index.scss';

import { MainViewTypes, InteractionTypes } from '../../../../../types/data';
import { CitationFlowType, ImpactType } from '../../../../../types/data.global';
import { drawBubbleTreemap } from './drawBubbleTreemap';

// svgSize and glyphStyle: read from uiReducer (see the component below)

import _ from 'lodash';
import * as d3 from 'd3';

type BubbleNodeDatum = {
  name: string;
  type: string;
  x: number;
  y: number;
  radius: number;
  value?: number;
  children?: BubbleNodeDatum[];
};

interface HighlightedGrantGroupNode {
  grantFieldID: string,
  grantFieldName: string,
}

interface InitializeBubbleTreemapProps {
  // Main data
  entityFieldGraphData: any;
  predictionDataDict: MainViewTypes.PredictionResultDict;

  // UI parameters
  selectedImpactTypeList: string[];
  impactType: string;
  impactTypeRefined: string;
}

const InitializeBubbleTreemap: FC<InitializeBubbleTreemapProps> = (props) => {

  const { entityFieldGraphData, predictionDataDict, selectedImpactTypeList, impactType, impactTypeRefined } = props;

  const dispatch = useDispatch();
  // Make the action references stable
  const actions = useMemo(
    () => bindActionCreators(actionCreators, dispatch),
    [dispatch]
  );
  const allActions = actions as unknown as { [name: string]: (...args: any[]) => any }; // For switchTopicLevel
  const {
    // Layout data
    updateLeafNodeInitialPositionList,
    updateIsInitializeBubbleTreemapFinished,
    updateLeafNodeSizeScale,
    updateBubbleTreemapGeometryGroup,

    // UI

    // Wordle
    isShowWordle,
    updateWordlePosition,
    updateWordleEntity,

    // Interaction
    updateSelectedImpactEntityField,
    isShowPredictionFlow,
    isShowHistoricalFlow,
    updatePredictionSearchResult,
    getPredictionGrants4PIView,
    onClickGrantFieldNode,
    onClickImpactFieldNode,

    // Layout
    getMainViewlayoutOptimizationParams,
    isOptimizingMainViewLayoutFinished,
  } = actions;

  // UI reducer
  const grantSelection: GrantSelection = useSelector((state: State) => state.dataReducer?.grantSelection) as GrantSelection;
  const sharedBubbleTreemapStyle: MainViewTypes.BubbleTreemapStyle = useSelector((state: State) => state.uiReducer?.sharedBubbleTreemapStyle) as MainViewTypes.BubbleTreemapStyle;
  const svgSize: MainViewTypes.SVGSize = useSelector((state: State) => state.uiReducer?.svgSize) as MainViewTypes.SVGSize;
  const glyphStyle: MainViewTypes.GlyphStyle = useSelector((state: State) => state.uiReducer?.glyphStyle) as MainViewTypes.GlyphStyle;
  const isEntityTypeGraphFinished = useSelector((state: State) => state.dataReducer?.isEntityTypeGraphFinished) as boolean;

  // Data reducer
  const entityTypeLayoutData = useSelector((state: State) => state.dataReducer?.entityTypeLayoutData) as any;

  // New data can unmount this component: a late answer for the previous data is dropped
  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => { isMountedRef.current = false; };
  }, []);

  // One-time guard: only one request is allowed per round
  const layoutRequestedRef = useRef(false);
  // Reset the "requested" guard at the start of each main view refresh.
  useEffect(() => {
    // Whenever the mainview inputs change, reset the "send only once" guard
    layoutRequestedRef.current = false;
  }, [entityTypeLayoutData, selectedImpactTypeList, impactType, impactTypeRefined]);

  // Pre-process: UI parameters
  const bubbleTreemapStyle = sharedBubbleTreemapStyle;

  // 1-2 Calc bubble treemap (entity-field level): for all impact types
  // Input: `entityFieldGraphData`

  // Fetch data from redux
  // UI reducer
  const fieldLevelRange: InteractionTypes.UIParamFieldLevelRangeDict = useSelector((state: State) => state.uiReducer?.fieldLevelRange) as InteractionTypes.UIParamFieldLevelRangeDict;
  const citationFlowType: string = useSelector((state: State) => state.uiReducer?.citationFlowType) as string;
  const isShowLeafNode: boolean = useSelector((state: State) => state.uiReducer?.isShowLeafNode) as boolean;

  // useMemo keeps the references stable
  const { updatedEntityFieldData } = useMemo(() => {
    let mv: any = {};
    if (!_.isEmpty(entityFieldGraphData)) {
      if (impactType === ImpactType.INDIRECT_IMPACT_FOLDED) {
        const node_IndirectImpact_folded = _.omit(
          entityFieldGraphData[impactTypeRefined].node,
          'paper'
        );
        mv = {
          node: node_IndirectImpact_folded,
          link: entityFieldGraphData[impactTypeRefined].link.folded,
          grant_field_level_data: entityFieldGraphData[impactTypeRefined].grant_field_level_data,
        };
      } else if (impactType === ImpactType.DIRECT_IMPACT) {
        mv = entityFieldGraphData[impactType];
      }
    }

    const input: any[] = [];
    if (!_.isEmpty(mv)) {
      // If node is an object rather than an array, keep a stable order (optional, but recommended)
      const entries = Array.isArray(mv.node)
        ? mv.node
        : Object.values(mv.node);

      entries.forEach((entityData: any) => {
        const hierarchicalData = _.cloneDeep(entityData['hierarchical_entity_field_data']);
        if (hierarchicalData) input.push(hierarchicalData);
      });
    }

    return { mainviewData: mv, updatedEntityFieldData: input };
  }, [entityFieldGraphData, impactType, impactTypeRefined]);

  // Circle packing: entity-field level
  const predictionData = predictionDataDict.grant_id_list_subinstitution;  // To show prediction result
  const [packedImpactEntityAll, setPackedImpactEntityAll] = useState<any>();

  // Calc circumscribed circle radius (the circumscribed circle of each impact node type)
  const [circumscribedRadii, setCircumscribedRadii] = useState<{[key: string]: number}>({});
  const groupRefs = useRef<{[key: string]: SVGGElement | null}>({});
  function shallowEqualNumberMap(a: Record<string, number>, b: Record<string, number>) {
    const ak = Object.keys(a), bk = Object.keys(b);
    if (ak.length !== bk.length) return false;
    for (const k of ak) if (a[k] !== b[k]) return false;
    return true;
  }
  // Effect to calculate circumscribed radii after render
  useEffect(() => {
    // Render once, calculate once
    const newRadii: {[key: string]: number} = {};
    Object.entries(groupRefs.current).forEach(([impactType, ref]) => {
      if (ref) {
        const bbox = ref.getBBox();
        const radius = Math.max(bbox.width, bbox.height) / 2;
        newRadii[impactType] = radius;
      }
    });

    // Compare the values before updating
    // Only trigger the downstream dependency chain when the radius actually changes; this noticeably reduces "pointless re-renders".
    setCircumscribedRadii(prev =>
      shallowEqualNumberMap(prev, newRadii) ? prev : newRadii
    );
  }, [packedImpactEntityAll]); // Recalculate when packed data changes

  const svgR: number = Math.min(svgSize.width, svgSize.height) / 2;

  // Pre-process data for circle packing
  const leafNodeSizeScaleType = bubbleTreemapStyle.leafNodeSizeScaleType;
  useEffect(() => {
    // Clear previous packed data to ensure clean state
    setPackedImpactEntityAll(null);

    // Check if circle packing can be run
    if (updatedEntityFieldData.length === 0) return; // Ensure we have data
    if (selectedImpactTypeList.length === 0) return; // Ensure we have selected types

    const impactTypeEntityAll: BubbleNodeDatum = {
      name: 'impact-type-entity-root',
      type: 'root',
      x: bubbleTreemapStyle.x,
      y: bubbleTreemapStyle.y,
      radius: bubbleTreemapStyle.radius,
      children: [] as BubbleNodeDatum[],
    };

    // Only add entities that are in selectedImpactTypeList
    updatedEntityFieldData.forEach(entityData => {
      const entityName = entityData.name;
      const entityType = entityData.type;
      const children = entityData.children;

      if ((entityName === 'grant') || (!selectedImpactTypeList.includes(entityName))) {
        // Skip entities not in selectedImpactTypeList
        return;
      } else {
        impactTypeEntityAll.children!.push({
          name: entityName,
          type: entityType,
          x: 0,
          y: 0,
          radius: 0,
          children: children,
        });
      }
    });

    let root = d3.hierarchy<BubbleNodeDatum>(impactTypeEntityAll)
                    .sum((d: BubbleNodeDatum) => d.value ?? 0);

    // Set leaf node size scale
    if (leafNodeSizeScaleType === 'linear') {
      // Pass
    } else if (bubbleTreemapStyle.leafNodeSizeScaleType === 'pow') {
      root = d3.hierarchy<BubbleNodeDatum>(impactTypeEntityAll)
              .sum((d: BubbleNodeDatum) => Math.pow(d.value ?? 0, bubbleTreemapStyle.powParam));
    } else if (bubbleTreemapStyle.leafNodeSizeScaleType === 'log') {
      root = d3.hierarchy<BubbleNodeDatum>(impactTypeEntityAll)
              .sum((d: BubbleNodeDatum) => Math.log10((d.value ?? 0) + 1));
    }

    // Start circle packing
    const packLayout = d3.pack<BubbleNodeDatum>()
      .size([impactTypeEntityAll.radius, impactTypeEntityAll.radius])
      .padding(bubbleTreemapStyle.padding.leafNodePadding);
    const packedData = packLayout(root);  // Perform circle packing within each entity node
    const dataTempOneRoot = packedData.descendants();

    // Update state: as the input for drawBubbleTreemap()
    setPackedImpactEntityAll(dataTempOneRoot);
  },
  [
    selectedImpactTypeList,
    updatedEntityFieldData,
  ]);

  // Functions for interactions
  const [highlightedNode, setHighlightedNode] = useState<HighlightedGrantGroupNode>({
    grantFieldID: '',
    grantFieldName: '',
  });
  // Mode switch: clear the highlighted (clicked) impact topic node
  useEffect(() => {
    setHighlightedNode({ grantFieldID: '', grantFieldName: '' });
  }, [citationFlowType]);

  // Event callbacks (keep references stable)
  const handleMouseRightClick = useCallback((e: MouseEvent, id: string) => {
  }, []);

  const handleMouseLeave = useCallback((e: MouseEvent, id: string) => {
    isShowWordle(false);
  }, [isShowWordle]);

  const handleMouseEnter = useCallback((e: MouseEvent, id: string) => {
    const parts = id.split('-');
    const fieldID: string = parts[2];
    const impactEntity: string = parts[3];
    isShowWordle(true);
    updateWordlePosition({ left: e.clientX + 24, top: e.clientY + 24 });
    updateWordleEntity({ entity: impactEntity, fieldID });
  }, [isShowWordle, updateWordlePosition, updateWordleEntity]);

  const handleMouseOnClick = useCallback((e: MouseEvent, id: string) => {
    const parts = id.split('-');
    const fieldID: string = parts[2];
    const impactEntity: string = parts[3];

    if (citationFlowType === CitationFlowType.HISTORICAL) {
      updateSelectedImpactEntityField({ [impactEntity]: fieldID });
      isShowPredictionFlow(false);
      isShowHistoricalFlow(true);
    } else if (citationFlowType === CitationFlowType.PREDICTION) {
      // Check the topic level / coverage of the prediction model first (see predictionTopicCheck.ts)
      const topicCheck = checkPredictionTopic(predictionDataDict?.prediction_info, impactTypeRefined, impactEntity, fieldID, fieldLevelRange);
      if (topicCheck.kind === 'levelMismatch') {
        confirmSwitchToPredictionLevel(impactEntity, topicCheck.currentLevel, topicCheck.predictionLevel, fieldLevelRange,
          (newFieldLevelRange) => switchTopicLevel(allActions, newFieldLevelRange, citationFlowType, impactType));
        return;
      }
      if (topicCheck.kind === 'notCovered') {
        showTopicNotCoveredNote();
        return;
      }
      if (topicCheck.kind === 'newsfeed') {
        showNewsfeedPredictionNote(); // Same predicted grants for every news topic: no recomputation, just a note
      }

      const predictionSearchResult: MainViewTypes.PredictionSearchResult = {
        entity: impactEntity,
        fieldIDList: [fieldID],
      };
      updatePredictionSearchResult(predictionSearchResult);
      isShowPredictionFlow(true);
      isShowHistoricalFlow(false);

      // Guard: an entity can be missing from the prediction result (e.g. no prediction model output for it)
      const predictedData = predictionData?.[impactTypeRefined]?.[impactEntity]
        ?.find((d: MainViewTypes.PredictionEntityFieldIDUnit) => d.field_id === fieldID);
      // Update the PI view whenever the (selected-scope) prediction exists
      if (predictedData) {
        getPredictionGrants4PIView(grantSelection, fieldLevelRange, impactTypeRefined, impactEntity, fieldID);
      }
      onClickGrantFieldNode({ grantFieldID: '', grantFieldName: '', impactType });
      onClickImpactFieldNode({ impactType: '', impactEntity: '', impactFieldID: '' });
      setHighlightedNode({ grantFieldID: fieldID, grantFieldName: impactEntity });
    }
  }, [
    citationFlowType, impactType, impactTypeRefined,
    predictionData, predictionDataDict, grantSelection, fieldLevelRange, allActions,
    updateSelectedImpactEntityField, isShowPredictionFlow, isShowHistoricalFlow,
    updatePredictionSearchResult, getPredictionGrants4PIView,
    onClickGrantFieldNode, onClickImpactFieldNode
  ]);

  const padding: number = bubbleTreemapStyle.padding.outerPadding;
  const curvature: number = 10;

  // Helper functions

  // Transform function (useCallback keeps the reference stable)
  const getTransformedValue = useCallback((value: number, scaleType: string) => {
    switch (scaleType) {
      case 'pow':    return Math.pow(value, bubbleTreemapStyle.powParam);
      case 'linear': return value;
      case 'log':    return Math.log(value + 1);
      default:       return value;
    }
  }, [bubbleTreemapStyle.powParam]);

  // Extract the scale factor
  const extractScaleFactor = useCallback((referenceNodeValue: number, referenceNodeR: number, scaleType: string) => {
    const transformedValue = getTransformedValue(referenceNodeValue, scaleType);
    const theoreticalRadius = Math.sqrt(transformedValue / Math.PI);
    return referenceNodeR / theoreticalRadius;
  }, [getTransformedValue]);

  // Memoized computation that depends on the data and stable callbacks

  const treemapComputed = useMemo(() => {
    // Ensure we have valid packed data before proceeding
    if (!packedImpactEntityAll || packedImpactEntityAll.length === 0) {
      return null;
    }

    return drawBubbleTreemap(
      packedImpactEntityAll,
      updatedEntityFieldData,
      selectedImpactTypeList,
      leafNodeSizeScaleType,
      isShowLeafNode,
      groupRefs,
      highlightedNode,
      handleMouseRightClick,
      handleMouseLeave,
      handleMouseEnter,
      handleMouseOnClick,
      padding,
      curvature,
      extractScaleFactor,
      getTransformedValue,
    ) as {
      bubbleTreemapEntityGroupList: MainViewTypes.BubbleTreemapEntityTypeGroup[],
      bubbleTreemapGeometryGroup: MainViewTypes.BubbleTreemapGeometryGroup[],
      leafNodePositions: MainViewTypes.LeafNodePosition[],
      leafNodeSizeScale: number,
    };
  }, [
    // Core data dependencies
    packedImpactEntityAll,
    selectedImpactTypeList,
    updatedEntityFieldData,

    // UI state dependencies
    leafNodeSizeScaleType,

    // Layout dependencies
    isEntityTypeGraphFinished,
    padding,
    curvature,

    // Function dependencies
    extractScaleFactor, // Already a useCallback
    getTransformedValue, // Already a useCallback
    handleMouseRightClick,
    handleMouseLeave,
    handleMouseEnter,
    handleMouseOnClick,
  ]);

  // Sequential: run the layout optimization after the first two steps finish
  useEffect(() => {
    if (_.isEmpty(circumscribedRadii)) return;
    if (!entityTypeLayoutData) return;
    if (!isEntityTypeGraphFinished) return;

    // Guard: send only once per round
    if (layoutRequestedRef.current) return;

    if (!_.isEmpty(circumscribedRadii) && entityTypeLayoutData && isEntityTypeGraphFinished) {
      // Prepare parameters
      const groupsWithData = _.keyBy((treemapComputed?.bubbleTreemapEntityGroupList ?? []).filter(group => group.bubbles), 'entityType');
      const parameters = {
        svgMaxR: svgR,
        grantGlyphGroupR: glyphStyle.grantGlyphGroupR,
        circumscribedRadiiDict: circumscribedRadii,
        rayUnitVectorDict: entityTypeLayoutData.nodeDirections_ray_unit_vectors,
        relativeLengthDict: entityTypeLayoutData.nodeDistances,
        circumscribedCircleDict: _.mapValues(groupsWithData, group => group.circumscribedCircle),
        bubbleDict: _.mapValues(groupsWithData, group => group.bubbles),
      };
      // The groups of the previous data: `circumscribedRadii` is about to change, which runs this again
      if (!Object.keys(circumscribedRadii).every(type => groupsWithData[type])) return;

      // Call backend function
      const layoutOptimization = async () => {
        try {
          await getMainViewlayoutOptimizationParams(parameters, () => isMountedRef.current);
        } catch (error) {
          console.error(error);
        } finally {
          if (isMountedRef.current) isOptimizingMainViewLayoutFinished(true);
        }
      };
      layoutOptimization();
    }
  }, [
    // Keep only "data dependencies"; do not put action functions here
    circumscribedRadii,
    entityTypeLayoutData,
    svgR,
    isEntityTypeGraphFinished,
    glyphStyle.grantGlyphGroupR,
  ]);

  // Use the memo result (keep the original variable names so the logic below does not change)
  const {
    bubbleTreemapEntityGroupList = [],
    bubbleTreemapGeometryGroup = [],
    leafNodePositions: leafNodePositionList = [],
    leafNodeSizeScale = 0,
  } = treemapComputed ?? {};

  const bubbleTreemapEntityTypeGroupElementList =
    bubbleTreemapEntityGroupList.map(et => et.JSXElement);

  const bubbleTreemapEntityTypeCenterXYList =
    bubbleTreemapEntityGroupList.map(et => ({ center: et.center, entityType: et.entityType }));

  // Circumscribed circles layer (the circumscribed circle of each impact type bubble), for checking the layout
  // Memoize the circumscribed circle layer; it only re-renders when the center or radius changes
  const renderCircumscribedCircles = useMemo(() => {
    return bubbleTreemapEntityTypeCenterXYList
      .map(({ center, entityType }) => {
        const r = circumscribedRadii[entityType];
        if (!r) return null;
        return (
          <circle
            key={`circumscribed-circle-${entityType}`}
            id={`circumscribed-circle-${entityType}`}
            cx={center.x}
            cy={center.y}
            r={r}
            fill="none"
            stroke="#ff000033"
            strokeWidth={2}
            strokeDasharray="5,5"
          />
        );
      })
      .filter(Boolean) as JSX.Element[];
  }, [bubbleTreemapEntityTypeCenterXYList, circumscribedRadii]);

  // Check if initial positions have been set
  const isEntityFieldGraphFinished = useSelector((state: State) => state.dataReducer?.isEntityFieldGraphFinished) as boolean;

  // Update redux state (moved to useEffect to prevent infinite loops)
  useEffect(() => {
    // Only update if we have data and haven't already finished the initial setup
    if (leafNodePositionList.length > 0 && bubbleTreemapEntityTypeCenterXYList.length > 0 && !isEntityFieldGraphFinished) {
      // Update leaf node scale in redux
      updateLeafNodeSizeScale(leafNodeSizeScale, leafNodeSizeScaleType);
      // Store leaf node positions to state - for drawing edges
      updateLeafNodeInitialPositionList({
        leafNodePositionList: leafNodePositionList,
        bubbleTreemapEntityTypeCenterXYList: bubbleTreemapEntityTypeCenterXYList,
      });
      // Send a signal of finished_drawing bubble treemap to start drawing citation links
      updateIsInitializeBubbleTreemapFinished(true);

      // Store the bubble treemap GeometryGroup
      updateBubbleTreemapGeometryGroup(bubbleTreemapGeometryGroup);
    }
  }, [leafNodePositionList, bubbleTreemapEntityTypeCenterXYList, leafNodeSizeScale, leafNodeSizeScaleType, isEntityFieldGraphFinished, updateLeafNodeSizeScale, updateLeafNodeInitialPositionList, updateIsInitializeBubbleTreemapFinished]);

  // Adjust layout with optimization function
  // Ideally the node positions (2-3) are determined before the contour is added (2-2)

  return (
    <g id="initialize-bubble-treemap-g" opacity={0}>
      {bubbleTreemapEntityTypeGroupElementList}
      {renderCircumscribedCircles}
    </g>
  );
};

export default InitializeBubbleTreemap;
