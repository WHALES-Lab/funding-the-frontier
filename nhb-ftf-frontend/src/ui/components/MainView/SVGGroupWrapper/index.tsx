import { FunctionComponent as FC, useMemo } from 'react';
import { useSelector } from 'react-redux';
import { State } from '../../../../state';
import './index.scss';

import InitializeBubbleTreemap from './InitializeBubbleTreemap';
import EntityTypeLevelGraph2025 from './EntityTypeLevelGraph2025';
import GrantTypeNode from '../GrantTypeNode';
import EntityFieldLevelCitationFlow from '../EntityFieldLevelCitationFlow';
import EntityFieldLevelHighlightedImpactNode from '../EntityFieldLevelHighlightedImpactNode';

import { MainViewTypes } from '../../../../types/data';
import OptimizedBubbleTreemap from './OptimizedBubbleTreemap';


interface SVGGroupWrapperProps {
    entityTypeGraphData: MainViewTypes.EntityTypeGraphData;
    entityFieldGraphData: any;
    grantNodeGlyphData: MainViewTypes.GrantNodeGlyphDataUnit[];
    predictionDataDict: MainViewTypes.PredictionResultDict;
    selectedImpactTypeList: string[];
}

const SVGGroupWrapper: FC<SVGGroupWrapperProps> = (props) => {
    const { entityTypeGraphData, entityFieldGraphData, grantNodeGlyphData, predictionDataDict, selectedImpactTypeList } = props;

    // Data reducer
    const isEntityTypeGraphFinished: boolean = useSelector((state: State) => state.dataReducer?.isEntityTypeGraphFinished) as boolean;
    const isInitializeBubbleTreemapFinished: boolean = useSelector((state: State) => state.uiReducer?.isInitializeBubbleTreemapFinished) as boolean;
    const isOptimizedBubbleTreemapFinished: boolean = useSelector((state: State) => state.uiReducer?.isOptimizedBubbleTreemapFinished) as boolean;

    // UI reducer
    const svgSize: MainViewTypes.SVGSize = useSelector((state: State) => state.uiReducer?.svgSize) as MainViewTypes.SVGSize;
    const entityTypeLayoutData: any = useSelector((state: State) => state.dataReducer?.entityTypeLayoutData) as any;
    const cleanMainviewGraph: boolean = useSelector((state: State) => state.uiReducer?.cleanMainviewGraph) as boolean;
    const impactType: string = useSelector((state: State) => state.uiReducer?.impactType) as string;
    const parts = impactType.split('_');
    const impactTypeRefined = parts.slice(0, 2).join('_');

    // Keep the graph centered when the view is resized after the layout is done.
    // The layout is computed once, around the SVG center of that moment (the grant node is pinned
    // there). A later width change does not re-run it (that would be slow and reshuffle the graph);
    // instead the whole graph is shifted so the grant node sits on the current SVG center again.
    const recenterOffset = useMemo(() => {
      const grantNode = entityTypeLayoutData?.nodes?.find((node: MainViewTypes.EntityTypeNode) => node.id === 'grant');
      if (!grantNode || !svgSize?.width || !svgSize?.height) return { x: 0, y: 0 };
      return { x: svgSize.width / 2 - grantNode.x, y: svgSize.height / 2 - grantNode.y };
    }, [entityTypeLayoutData, svgSize?.width, svgSize?.height]);

    // Draw element

    // Step 1: two parallel steps:

    // Parallel computation (no rendering)

    // 1-1 Calc backbone graph (entity-type level) using force-directed layout

    let entityTypeLevelGraph2025: JSX.Element = <></>;
    if (entityTypeGraphData && selectedImpactTypeList.length > 0 && impactType) {
      entityTypeLevelGraph2025 =  <EntityTypeLevelGraph2025
        entityTypeGraphData={entityTypeGraphData}
        selectedImpactTypeList={selectedImpactTypeList}
        impactType={impactType}
                                  />;
    }

    // 1-2 Calc bubble treemap (entity-field level): for all impact types
    // Input: `entityFieldGraphData`

    // Implemented in InitializeBubbleTreemap/index.tsx
    let initializedBubbleTreemap: JSX.Element = <></>;
    if (entityTypeGraphData && selectedImpactTypeList.length > 0 && impactType && impactTypeRefined) {
      initializedBubbleTreemap = <InitializeBubbleTreemap
        entityFieldGraphData={entityFieldGraphData}
        predictionDataDict={predictionDataDict}
        selectedImpactTypeList={selectedImpactTypeList}
        impactType={impactType} impactTypeRefined={impactTypeRefined}
                                  />;
    }

    let optimizedBubbleTreemap: JSX.Element = <></>;
    if (initializedBubbleTreemap !== <></>) {
      optimizedBubbleTreemap = <OptimizedBubbleTreemap entityFieldGraphData={entityFieldGraphData} predictionDataDict={predictionDataDict} />;
    }

    // 2-2 Grant node layout (another force-directed, mentioned in paper, three types of forces)
    // Grant glyph
    let grantTypeNode: JSX.Element = <></>;
    if (grantNodeGlyphData && predictionDataDict && entityFieldGraphData && isEntityTypeGraphFinished) {
      grantTypeNode = <GrantTypeNode
        glyphDataAll={grantNodeGlyphData}
        entityFieldGraphData={entityFieldGraphData} // For filtering topK grant field nodes, based on impactType
        predictionData={predictionDataDict.grant_id_list_subinstitution} // To show prediction result
                      />;
    }

    // Calc link position and draw link
    // Entity-field level (hierarchical edge bundling, customized version)
    let entityFieldCitationFlowElement = <></>;
    if (isEntityTypeGraphFinished && isInitializeBubbleTreemapFinished && isOptimizedBubbleTreemapFinished) {
      entityFieldCitationFlowElement = <EntityFieldLevelCitationFlow
        entityFieldGraphData={entityFieldGraphData}
                                        />;
    }

    // Highlight grant field node's impact nodes
    let highlightedGrantField_ImpactNodeElement = <></>;
    if (isEntityTypeGraphFinished && isInitializeBubbleTreemapFinished && isOptimizedBubbleTreemapFinished) {
      highlightedGrantField_ImpactNodeElement = <EntityFieldLevelHighlightedImpactNode entityFieldGraphData={entityFieldGraphData} />;
    }

    if (cleanMainviewGraph) {
      return <></>;
    } else {
      return (
        <g className="mainview-recenter" transform={`translate(${recenterOffset.x}, ${recenterOffset.y})`}>
          {entityTypeLevelGraph2025}
          {initializedBubbleTreemap}
          {optimizedBubbleTreemap}
          {entityFieldCitationFlowElement}
          {grantTypeNode}
          {highlightedGrantField_ImpactNodeElement}

          {/* Circumscribed circles layer (circumscribed circle of each impact type bubble), for checking the layout */}
          <g id="circumscribed-circles-layer">
          </g>

          {/* Center points of the entity types, for checking the layout */}
          <g id="test-center-list">
          </g>
        </g>
      );
    }
};

export default SVGGroupWrapper;
