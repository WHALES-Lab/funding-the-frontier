import { GrantSelection } from '../../../../../types/grantSelection';
import { FunctionComponent as FC, useEffect, useMemo, useRef } from 'react';
import { useSelector, useDispatch } from 'react-redux';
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
import _ from 'lodash';
import { MainViewTypes, InteractionTypes } from '../../../../../types/data';
import { CitationFlowType, ImpactType } from '../../../../../types/data.global';

interface OptimizedBubbleTreemapProps {
  entityFieldGraphData: any;
  predictionDataDict: MainViewTypes.PredictionResultDict;
}

const OptimizedBubbleTreemap: FC<OptimizedBubbleTreemapProps> = (props) => {

  const { entityFieldGraphData, predictionDataDict } = props;

  // Redux
  const dispatch = useDispatch();
  const {
    updateLeafNodePositionList,
    updateIsOptimizedBubbleTreemapFinished,
    updateEntityFieldGraph_InputData,
    updateLeafNodeSizeScaleForHighlightedGrantField,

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
    updateHighlightedGrantFieldID,

    setShowEntityFieldLevelGraph,
    setShowEntityTypeLevelGraph
  } = bindActionCreators(actionCreators, dispatch);
  const allActions = bindActionCreators(actionCreators, dispatch) as unknown as { [name: string]: (...args: any[]) => any }; // For switchTopicLevel

  // UI reducer
  const grantSelection: GrantSelection = useSelector((state: State) => state.dataReducer?.grantSelection) as GrantSelection;
  const highlightedGrantFieldNode: MainViewTypes.HighlightedGrantFieldNode = useSelector((state: State) => state.dataReducer?.highlightedGrantFieldNode) as MainViewTypes.HighlightedGrantFieldNode;
  const highlightedImpactFieldNode: MainViewTypes.HighlightedImpactFieldNode = useSelector((state: State) => state.dataReducer?.highlightedImpactFieldNode) as MainViewTypes.HighlightedImpactFieldNode;
  const isShowPredictionGraph = useSelector((state: State) => state.uiReducer?.isShowPredictionGraph) as boolean;
  const isShowHistoricalGraph = useSelector((state: State) => state.uiReducer?.isShowHistoricalGraph) as boolean;
  const isInitializeBubbleTreemapFinished = useSelector((state: State) => state.uiReducer?.isInitializeBubbleTreemapFinished) as boolean;
  const isOptimizingMainViewLayoutFinished = useSelector((state: State) => state.dataReducer?.isOptimizingMainViewLayoutFinished) as boolean;

  // Data reducer
  const leafNodeSizeScale = useSelector((state: State) => state.dataReducer?.leafNodeSizeScale) as number;
  const leafNodeSizeScaleType = useSelector((state: State) => state.dataReducer?.leafNodeSizeScaleType) as string;

  // New version:
  const impactType: string = useSelector((state: State) => state.uiReducer?.impactType) as string;
  const fieldLevelRange: InteractionTypes.UIParamFieldLevelRangeDict = useSelector((state: State) => state.uiReducer?.fieldLevelRange) as InteractionTypes.UIParamFieldLevelRangeDict;
  const citationFlowType: string = useSelector((state: State) => state.uiReducer?.citationFlowType) as string;
  const isShowLeafNode: boolean = useSelector((state: State) => state.uiReducer?.isShowLeafNode) as boolean;
  const bubbleTreemapGeometryGroup = useSelector((state: State) => state.dataReducer?.bubbleTreemapGeometryGroup) as MainViewTypes.BubbleTreemapGeometryGroup[];
  const parts = impactType.split('_');
  const impactTypeRefined = parts.slice(0, 2).join('_');

  const entityTypeLayoutData = useSelector((state: State) => state.dataReducer?.entityTypeLayoutData) as any;
  const mainviewLayoutOptimizationParams = useSelector((state: State) => state.dataReducer?.mainviewLayoutOptimizationParams) as MainViewTypes.MainViewLayoutOptimizationParams | undefined;
  const leafNodePosition_InitialCenter = useSelector((state: State) => state.dataReducer?.leafNodePosition_InitialCenter) as {
    leafNodePositionList: MainViewTypes.LeafNodePosition[];
    bubbleTreemapEntityTypeCenterXYList: MainViewTypes.BubbleTreemapCenterPositionWrapper[];
  };

  // Split out the nullable parameters to avoid returning early before the hooks
  const Scale = mainviewLayoutOptimizationParams?.Scale ?? 1;
  const CentersXY = mainviewLayoutOptimizationParams?.CentersXY; // Relative to the grant node

  // Update node size scale
  const updatedLeafNodeSizeScale = leafNodeSizeScale * Scale;

  // Computation section: pure computation only, no dispatch (fixed order)

  // Compute the "updated impact centers" based on entityTypeLayoutData
  const { updatedImpactTypeBubbleTreemapCenterList } = useMemo(() => {
    const nodes = entityTypeLayoutData?.nodes || [];
    const grant = nodes.find((n: any) => n.group === 'grant') || null;
    const impacts = nodes.filter((n: any) => n.group !== 'grant');

    // Position relative to the grant node, from the backend; an impact type without data has none.
    const getOffset = (node: any): [number, number] | null => CentersXY?.[node.id] ?? null;
    const updatedCenters: any[] = [];
    if (grant) {
      impacts.forEach((node: any) => {
        const offset = getOffset(node);
        if (offset) updatedCenters.push({ x: grant.x + offset[0], y: grant.y + offset[1], group: node.group, id: node.id });
      });
    }
    return { grantNode: grant, updatedImpactTypeBubbleTreemapCenterList: updatedCenters };
  }, [entityTypeLayoutData?.nodes, CentersXY]);

  // Generate the optimized JSX of each entity group (scale around the original center first, then translate the whole group to the new center)

  // Copy from InitializeBubbleTreemap()
  let mainviewData: any = {};
  let entityFieldGraph_InputData: any[] = [];
  if (!_.isEmpty(entityFieldGraphData)) {
    // Only for impactType === 'indirect_impact_folded': create a new object without the 'paper' key
    if (impactType === ImpactType.INDIRECT_IMPACT_FOLDED) {
      let node_IndirectImpact_folded = _.omit(entityFieldGraphData[impactTypeRefined].node, 'paper');
      mainviewData = {
        'node': node_IndirectImpact_folded,
        'link': entityFieldGraphData[impactTypeRefined].link.folded,
        'grant_field_level_data': entityFieldGraphData[impactTypeRefined].grant_field_level_data
      };
    } else if (impactType === ImpactType.DIRECT_IMPACT) {
      mainviewData = entityFieldGraphData[impactType];
    }

    // Get `entityFieldGraph_InputData`
    _.forEach(mainviewData.node, (entityData: any, entity: string) => {
      const hierarchicalData = _.cloneDeep(entityData['hierarchical_entity_field_data']);
      // Check if hierarchicalData is not null before trying to set properties
      if (hierarchicalData) {
        // Update radius
        // The radius of the entity_type node is a fixed constant (R=100), not scaled with the canvas size
        entityFieldGraph_InputData.push(hierarchicalData);
      }
    });
  }
  const predictionData = predictionDataDict.grant_id_list_subinstitution;  // To show prediction result
  const updatedEntityFieldData = entityFieldGraph_InputData;

  const handleMouseRightClick = (e: MouseEvent, id: string) => {
  };
  const handleMouseLeave = (e: MouseEvent, id: string) => {

    // Hide wordle
    isShowWordle(false);
  };
  const handleMouseEnter = (e: MouseEvent, id: string) => {
    const parts = id.split('=');
    const fieldID: string = parts[2];
    const impactEntity: string = parts[3];

    // Show wordle
    isShowWordle(true);
    updateWordlePosition({
      left: e.clientX + 24,
      top: e.clientY + 24,
    });
    updateWordleEntity({
      // Impact type (direct/indirect): just use the state variable impactType
      entity: impactEntity,
      fieldID: fieldID,
    });
  };
  const handleMouseOnClick = (e: MouseEvent, id: string) => {
    const parts = id.split('=');
    const fieldID: string = parts[2];
    const impactEntity: string = parts[3];

    if (citationFlowType === CitationFlowType.HISTORICAL) {
      // Update the selected impact field (bottom-right barchart, word cloud) and the highlighted impact field node
      if (fieldID === highlightedImpactFieldNode.impactFieldID) {
        // Unclick: also clear the selected impact field, so the views go back to their default (all data) state
        updateSelectedImpactEntityField({});
        // Clear up highlighted impact field node
        onClickImpactFieldNode({
          impactType: impactType,  // direct/indirect
          impactEntity: '', // Paper, patent, clinical_trial, policy, newsfeed
          impactFieldID: '', // C11.768, C23.888, etc.
        });
      } else {
        // Click: update the bottom-right bar chart
        updateSelectedImpactEntityField({
          [impactEntity]: fieldID,
        });
        onClickImpactFieldNode({
          impactType: impactType,  // direct/indirect
          impactEntity: impactEntity, // Paper, patent, clinical_trial, policy, newsfeed
          impactFieldID: fieldID, // C11.768, C23.888, etc.
        });
      }

      // And clear up historical selected grant_field node
      updateHighlightedGrantFieldID('');
      onClickGrantFieldNode({
        grantFieldID: '',
        grantFieldName: '',
        impactType: impactType,
      });

      // Show historical flow from this impact field node to all grant_field nodes
      isShowPredictionFlow(false);
      isShowHistoricalFlow(true);
    } else if (citationFlowType === CitationFlowType.PREDICTION) {
      // If prediction flow, highlight the prediction result: grantNode + flow highlight + PI view update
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
        entity: impactEntity, // 'clinical_trial',
        fieldIDList: [fieldID], // ['C11.768', 'C23.888'],
      };
      updatePredictionSearchResult(predictionSearchResult);

      // Update PI view
      let predictedData: MainViewTypes.PredictionEntityFieldIDUnit | undefined;
      if (predictionData[impactTypeRefined] && predictionData[impactTypeRefined][impactEntity]) {
        predictedData = predictionData[impactTypeRefined][impactEntity].find((fieldIDData: MainViewTypes.PredictionEntityFieldIDUnit) => fieldIDData.field_id === fieldID);
      }
      // Update the PI view whenever the (selected-scope) prediction exists
      if (predictedData) {
        getPredictionGrants4PIView(grantSelection, fieldLevelRange, impactTypeRefined, impactEntity, fieldID);
      }

      // Update highlighted impact field node
      if (fieldID === highlightedImpactFieldNode.impactFieldID) {
        // Clear up highlighted impact field node
        onClickImpactFieldNode({
          impactType: impactType,  // direct/indirect
          impactEntity: '', // Paper, patent, clinical_trial, policy, newsfeed
          impactFieldID: '', // C11.768, C23.888, etc.
        });
      } else {
        onClickImpactFieldNode({
          impactType: impactType,  // direct/indirect
          impactEntity: impactEntity, // Paper, patent, clinical_trial, policy, newsfeed
          impactFieldID: fieldID, // C11.768, C23.888, etc.
        });
      }

      // Clear the selected citation flow and the highlighted node
      onClickGrantFieldNode({
        grantFieldID: '',
        grantFieldName: '',
        impactType: impactType,
      });
    }
  };
  // Copy from InitializeBubbleTreemap()

  // New version
  const optimizedBubbleTreemapEntityTypeGroupElementList = useMemo(() => {
    const list = bubbleTreemapGeometryGroup.map((entityGroup: MainViewTypes.BubbleTreemapGeometryGroup) => {
      const { entityType, center, impactType, contourList_ImpactType_Data, leafNodeList_ImpactType_Data } = entityGroup;

      const originalJSXElementList: JSX.Element[] = [];
      // Copy same code from drawBubbleTreemap(): start
      // Find entity type force-directed graph node position
      const entityTypeGraph_NodePosition = updatedEntityFieldData.find(entity => entity.name === impactType);
      // Generate JSX element
      if ((leafNodeList_ImpactType_Data.length > 0) && (contourList_ImpactType_Data.length > 0) && (entityTypeGraph_NodePosition)) {
        // Draw leaf node
        const leafNodeElementList: JSX.Element[] = leafNodeList_ImpactType_Data.map((node: any, idx: number) => {
          // Set text label
          let textInfo: string = node.data.name;

          // Set fill color
          let fill = 'none';
          let fillText = 'white';
          let opacityText = 1;
          let opacity = 1;
          let leafNodeBorder = 'none';
          if (isShowLeafNode === false) {
            opacity = 0;
          }

          if (isShowPredictionGraph) {
            if (highlightedImpactFieldNode.impactFieldID === node.data.name && highlightedImpactFieldNode.impactEntity === impactType) {
              fill = 'url(#leaf-node-fill-predict)';
            } else if (highlightedImpactFieldNode.impactFieldID === '' && highlightedImpactFieldNode.impactEntity === '') {
              fill = 'url(#leaf-node-fill-predict)';
            } else {
              fill = 'none';
              opacityText = 0.8;
              opacity = 0;
              leafNodeBorder = 'rgb(255, 255, 255)';
            }
          } else if (isShowHistoricalGraph) {
            if (highlightedGrantFieldNode.grantFieldID !== '') {
              fill = 'none';
            } else if (highlightedImpactFieldNode.impactFieldID !== '') {
              if (highlightedImpactFieldNode.impactFieldID === node.data.name && highlightedImpactFieldNode.impactEntity === impactType) {
                fill = 'url(#leaf-node-fill)';
                opacity = 1;
              } else {
                fill = 'none';
                opacityText = 0.8;
                opacity = 1;
                leafNodeBorder = 'rgb(255, 255, 255)';
              }
            } else if ((highlightedGrantFieldNode.grantFieldID === '' && highlightedGrantFieldNode.grantFieldName === '') || (highlightedImpactFieldNode.impactFieldID === '' && highlightedImpactFieldNode.impactEntity === '')) {
              fill = 'url(#leaf-node-fill)';
            } else {
              fill = 'none';
              opacityText = 0.8;
              opacity = 0.2;
              leafNodeBorder = 'rgb(255, 255, 255)';
            }
          } else {
            fill = 'none';
          }

          return (
            <g key={`leaf-node-${node.data.name}-${impactType}`}
              id={`leaf=node=${node.data.name}=${impactType}`}
              style={{ cursor: 'pointer' }}
              onMouseEnter={(e) => {
                  const id = e.currentTarget.id;
                  handleMouseEnter(e as unknown as MouseEvent, id);
                }}
              onMouseLeave={(e) => {
                  const id = e.currentTarget.id;
                  handleMouseLeave(e as unknown as MouseEvent, id);
                }}
              onClick={(e) => {
                  const id = e.currentTarget.id;
                  handleMouseOnClick(e as unknown as MouseEvent, id);
                }}
            >
              <circle id={`leaf-node-r={${node.r}}-value={${node.data.value}}-${node.data.name}-${impactType}`}
                cx={node.x} cy={node.y} r={Math.pow(node.r, 1)}
                fill={fill}
                opacity={ opacity }
                stroke={leafNodeBorder}
                strokeWidth={3}
                strokeDasharray={'5 8'}
              />
              <text
                id={`leaf-node-text-label-${node.data.name}-${impactType}`}
                x={node.x}
                y={node.y}
                dy=".35em"
                textAnchor="middle"
                fill={fillText}
                opacity={ opacityText }
                style={{
                  fontSize: 'var(--t-svg-leaf-label-size)',
                  filter: 'drop-shadow(2px 2px 4px rgba(120, 120, 120, 0.3))',
                  textShadow: '2px 2px 4px rgba(88, 88, 88, 0.43)'
                }}
              >
                {textInfo}
              </text>
            </g>
          );
        });
        // Draw contour
        let fill = 'none';
        if (isShowPredictionGraph) {
          fill = 'url(#counter-node-fill-predict)';
        } else if (isShowHistoricalGraph) {
          fill = 'url(#counter-node-fill)';
        } else if (highlightedGrantFieldNode.grantFieldID === '' && highlightedGrantFieldNode.grantFieldName === '') {
          fill = 'url(#counter-node-fill)';
        } else {
          fill = 'none';
        }
        const contourElementList: JSX.Element[] = contourList_ImpactType_Data.map((arc, idx) => (
          <path key={`${idx}`} id={`${idx}`} d={arc.d} transform={arc.transform}
            fill={fill}
            fillOpacity={0.5}
            stroke="white" strokeWidth={1}  strokeOpacity={1}
          />
        ));

        // Draw current impact type bubble treemap group
        // Set position transformation for each impact type node's text label
        const centerX: number = _.meanBy(leafNodeList_ImpactType_Data, 'x');
        const centerY: number = _.meanBy(leafNodeList_ImpactType_Data, 'y');

        // Update JSX element
        originalJSXElementList.push(<g
          key={impactType}
          id={`bubble-treemap-${impactType}-g`}
          onContextMenu={(e) => {
            e.preventDefault();
            const id = e.currentTarget.id;
            handleMouseRightClick(e as unknown as MouseEvent, id);
          }}
        >
          {contourElementList}
          {leafNodeElementList}
          <text id={`bubble-treemap-text-label-${impactType}`} transform={`translate(${centerX}, ${centerY})`} style={{ fontSize: 'var(--t-svg-entity-label-size)' }} fill="#404040">{impactType}</text>
        </g>);
      } else {
        originalJSXElementList.push(<g key={impactType} id={impactType}></g>  // Empty element group
        );
      }
      // Copy same code from drawBubbleTreemap(): end

      // Add new: transformation from optimization algorithm
      const originalCenterX = center.x;
      const originalCenterY = center.y;

      const updated = updatedImpactTypeBubbleTreemapCenterList.find((c: any) => c.group === entityType);
      const updatedCenterX = updated?.x ?? originalCenterX;
      const updatedCenterY = updated?.y ?? originalCenterY;

      // Transforms are applied from right to left
      return (
        <g
          id={`optimized-bubble-treemap-entity-group-${entityType}`}
          key={`optimized-group-${entityType}`}
          transform={`translate(${updatedCenterX - originalCenterX}, ${updatedCenterY - originalCenterY})`}
        >
          <g
            transform={`
              translate(${originalCenterX}, ${originalCenterY})
              scale(${Scale ?? 1})
              translate(${-originalCenterX}, ${-originalCenterY})
            `}
          >
            {originalJSXElementList}
          </g>
        </g>
      );
    });
    return list;
  }, [
    bubbleTreemapGeometryGroup, updatedImpactTypeBubbleTreemapCenterList,
    Scale, citationFlowType,
    highlightedGrantFieldNode, highlightedImpactFieldNode, isShowPredictionGraph, isShowHistoricalGraph
  ]);

  // Transformed leaf node coordinates and radii (same transform as the SVG)
  const transformedLeafNodePositionList = useMemo(() => {
    const before = leafNodePosition_InitialCenter?.leafNodePositionList || [];
    const centersBefore = leafNodePosition_InitialCenter?.bubbleTreemapEntityTypeCenterXYList || [];

    if (!Scale || !updatedImpactTypeBubbleTreemapCenterList.length) return before;

    return before.map((leafNode) => {
      const entityType = leafNode.data.entityType;
      const originalCenter = centersBefore.find((c) => c.entityType === entityType)?.center;
      const updatedCenter = updatedImpactTypeBubbleTreemapCenterList.find((c: any) => c.group === entityType);

      if (!originalCenter || !updatedCenter) return leafNode;

      return {
        ...leafNode,
        x: (leafNode.x - originalCenter.x) * Scale + updatedCenter.x,
        y: (leafNode.y - originalCenter.y) * Scale + updatedCenter.y,
        r: leafNode.r * Scale,
      };
    });
  }, [
    Scale,
    leafNodePosition_InitialCenter?.leafNodePositionList,
    leafNodePosition_InitialCenter?.bubbleTreemapEntityTypeCenterXYList,
    updatedImpactTypeBubbleTreemapCenterList,
  ]);

  // Transformed center of each type
  const transformedBubbleTreemapEntityTypeCenterXYList = useMemo(() => {
    const before = leafNodePosition_InitialCenter?.bubbleTreemapEntityTypeCenterXYList || [];
    if (!updatedImpactTypeBubbleTreemapCenterList.length) return before;

    return before.map((c) => {
      const updated = updatedImpactTypeBubbleTreemapCenterList.find((u: any) => u.group === c.entityType);
      return updated ? { ...c, center: { x: updated.x, y: updated.y } } : c;
    });
  }, [leafNodePosition_InitialCenter?.bubbleTreemapEntityTypeCenterXYList, updatedImpactTypeBubbleTreemapCenterList]);

  // Side-effect section: write back to Redux (with deduplication)
  const prevPayloadHashRef = useRef<string>('');
  useEffect(() => {
    if (!isOptimizingMainViewLayoutFinished || !Scale) return;

    const payload = {
      leafNodePositionList: transformedLeafNodePositionList,
      bubbleTreemapEntityTypeCenterXYList: transformedBubbleTreemapEntityTypeCenterXYList,
    };

    const hash = JSON.stringify(payload);
    if (hash !== prevPayloadHashRef.current) {
      // Data reducer
      // Update node position
      updateLeafNodePositionList(payload);
      updateEntityFieldGraph_InputData(updatedImpactTypeBubbleTreemapCenterList);

      // Update node size scale
      updateLeafNodeSizeScaleForHighlightedGrantField(updatedLeafNodeSizeScale, leafNodeSizeScaleType); // New version: separate node size scale for (1) initialize/optimize field-level layout and (2) highlighted grant field, cause (2) always happen after (1)

      // UI reducer
      updateIsOptimizedBubbleTreemapFinished(true);
      setShowEntityFieldLevelGraph(true);
      setShowEntityTypeLevelGraph(true);

      prevPayloadHashRef.current = hash;
    }
  }, [
    isOptimizingMainViewLayoutFinished,
    Scale,
    transformedLeafNodePositionList,
    transformedBubbleTreemapEntityTypeCenterXYList,
    updatedImpactTypeBubbleTreemapCenterList,
    updateLeafNodePositionList,
  ]);

  // Early return for rendering: placed after all hooks to follow the Rules of Hooks
  if (!mainviewLayoutOptimizationParams || !isOptimizingMainViewLayoutFinished || !isInitializeBubbleTreemapFinished) {
    return null;
  }

  return (
    <g id="optimized-bubble-treemap-wrapper" className="fade-in-appear">
      {optimizedBubbleTreemapEntityTypeGroupElementList}
    </g>
  );
};

export default OptimizedBubbleTreemap;
