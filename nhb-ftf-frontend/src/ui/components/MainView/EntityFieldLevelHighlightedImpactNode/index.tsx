import { FunctionComponent as FC } from 'react';
import { useDispatch, useSelector } from 'react-redux'; // To call action creators
import { bindActionCreators } from 'redux';
import { actionCreators, State } from '../../../../state';
import _ from 'lodash';
import './index.scss';

import { CitationFlowType } from '../../../../types/data.global';
import { MainViewTypes } from '../../../../types/data';

// The shared bubble treemap style (uiReducer > sharedBubbleTreemapStyle, read in the component below) keeps the
// node size scaling consistent between the bubble treemap and the highlighted impact nodes

interface EntityFieldLevelHighlightedImpactNodeProps {
  entityFieldGraphData: any;
}

const EntityFieldLevelHighlightedImpactNode: FC<EntityFieldLevelHighlightedImpactNodeProps> = (props) => {

  const dispatch = useDispatch();
  const {
    isShowPredictionFlow,
    isShowHistoricalFlow,
    updateSelectedImpactEntityField,
  } = bindActionCreators(actionCreators, dispatch);

  const leafNodeSizeScale_ForHighlightedGrantField: any = useSelector((state: State) => state.dataReducer?.leafNodeSizeScale_ForHighlightedGrantField) as any;
  const nodePositionList: MainViewTypes.NodePosition[] = useSelector((state: State) => state.dataReducer?.nodePositionList) as MainViewTypes.NodePosition[];
  const impactType: string = useSelector((state: State) => state.uiReducer?.impactType) as string;

  // UI reducer
  // bubbleTreemapStyle, entityFieldLevelHighlightedImpactNodeStyle
  const sharedBubbleTreemapStyle: MainViewTypes.BubbleTreemapStyle = useSelector((state: State) => state.uiReducer?.sharedBubbleTreemapStyle) as MainViewTypes.BubbleTreemapStyle;
  const citationFlowType: string = useSelector((state: State) => state.uiReducer?.citationFlowType) as string;
  const impactStatisticsTypeList: string[] = useSelector((state: State) => state.uiReducer?.impactStatisticsTypeList) as string[];
  const highlightedGrantFieldID: string = useSelector((state: State) => state.dataReducer?.highlightedGrantFieldNode.grantFieldID) as string;
  const highlightedGrantFieldData: MainViewTypes.HighlightedGrantFieldData = useSelector((state: State) => state.dataReducer?.highlightedGrantFieldData) as MainViewTypes.HighlightedGrantFieldData;

  // Pre-process: UI parameters
  const bubbleTreemapStyle = sharedBubbleTreemapStyle;
  const entityFieldLevelHighlightedImpactNodeStyle = {
    leafNodeSizeScaleType: sharedBubbleTreemapStyle.leafNodeSizeScaleType,
    powParam: sharedBubbleTreemapStyle.powParam,
  };
  const leafNodeSizeScaleType: string = entityFieldLevelHighlightedImpactNodeStyle.leafNodeSizeScaleType;

  // Function for calculation
  // Apply to subset data
  const applyScaleToSubset = (value: number, scaleFactor: number, scaleType: string) => {
    const transformedValue = getTransformedValue(value, scaleType);
    const theoreticalRadius = Math.sqrt(transformedValue / Math.PI);
    return theoreticalRadius * scaleFactor;
  };
  // Transform function (the only difference)
  const getTransformedValue = (value: number, scaleType: string) => {
    switch (scaleType) {
      case 'pow': return Math.pow(value, bubbleTreemapStyle.powParam);
      case 'linear': return value;
      case 'log': return Math.log(value + 1);
      default: return value;
    }
  };

  // Function for interactions
  const handleMouseOnClick = (e: MouseEvent, id: string) => {
    const parts = id.split('-');
    const fieldID: string = parts[2];
    const impactEntity: string = parts[3];

    if (citationFlowType === CitationFlowType.HISTORICAL) {
      // Historical flow: update the bottom-right bar chart
      updateSelectedImpactEntityField({
        [impactEntity]: fieldID,
      });
      isShowPredictionFlow(false);
      isShowHistoricalFlow(true);
    } else if (citationFlowType === CitationFlowType.PREDICTION) {
      // Do nothing; this case does not occur
    }
  };

  // Highlight grant field node's impact nodes

  let highlightedGrantField_ImpactNodeList: JSX.Element[] = [];
  if ((highlightedGrantFieldID !== '') && (nodePositionList.length > 0)) {
    // Get position (x, y)
    let highlightedGrantField_ImpactNodeDataList: any[] = [];
    _.forEach(highlightedGrantFieldData, (entityTypeData: MainViewTypes.HighlightedGrantFieldDataUnit[], entityType: string) => {
      if (impactStatisticsTypeList.includes(entityType)) {
        const updatedEntityTypeData = entityTypeData.map(entity => {
          const correspondingNode = nodePositionList.find(node => node.id === entity.node_field_code.toString());
          if (correspondingNode) {
              return {
                  ...entity,
                  x: correspondingNode.x,
                  y: correspondingNode.y,
                  entity: entityType,
              };
          }
          return entity;
        });
        highlightedGrantField_ImpactNodeDataList = highlightedGrantField_ImpactNodeDataList.concat(updatedEntityTypeData);
      }
    });

    // Set JSX element
    highlightedGrantField_ImpactNodeList = highlightedGrantField_ImpactNodeDataList.map((impactNodeData, index) => {

      const value: number = impactNodeData.node_size;
      let r: number = 0;

      r = applyScaleToSubset(value, leafNodeSizeScale_ForHighlightedGrantField, leafNodeSizeScaleType);

      return (
        <g key={`highlight-circle-group-r={${r}}-value={${value}}-scale={${leafNodeSizeScale_ForHighlightedGrantField}}-${index}`}
          id={`leaf-node-${impactNodeData.entity}-${impactType}`}
          onClick={(e) => {
              const id = e.currentTarget.id;
              handleMouseOnClick(e as unknown as MouseEvent, id);
            }}
        >
          <circle key={`highlight-circle-r={${r}}-value={${value}}-scale={${leafNodeSizeScale_ForHighlightedGrantField}}-${index}`}
            id={`highlight-circle-r={${r}}-value={${value}}-scale={${leafNodeSizeScale_ForHighlightedGrantField}}-${index}`}
            cx={impactNodeData.x} cy={impactNodeData.y}
            r={r}
            fill="url(#leaf-node-fill)"
            opacity={1}
          />
        </g>

        // Known issue: the leaf node size scale is correct, but the num_impact_doc values of some grant fields may be off

      );
    });
  }

  return (
    <g id="highlighted-grant-field-impact-node-wrapper">
      {highlightedGrantField_ImpactNodeList}
    </g>
  );
};

export default EntityFieldLevelHighlightedImpactNode;
