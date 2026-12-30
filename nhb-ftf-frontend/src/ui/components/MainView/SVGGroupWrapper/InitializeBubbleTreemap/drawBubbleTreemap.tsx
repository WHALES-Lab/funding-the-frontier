import { contourHierarchy, lp } from '../../util/bubbletreemap';
import _ from 'lodash';
import * as d3 from 'd3';

import { MainViewTypes } from '../../../../../types/data';

interface HighlightedGrantGroupNode {
  grantFieldID: string,
  grantFieldName: string,
}

export const drawBubbleTreemap = (
  // Main data
  entityFieldList: any,

  // Other data
  updatedEntityFieldData: any[],

  // UI parameters
  selectedImpactTypeList: string[],
  leafNodeSizeScaleType: string, // 'pow', 'log', 'linear',
  isShowLeafNode: boolean,
  groupRefs: React.RefObject<{[key: string]: SVGGElement | null}>,

  // UI interaction
  highlightedNode: HighlightedGrantGroupNode,
  handleMouseRightClick: (e: MouseEvent, id: string) => void,
  handleMouseLeave: (e: MouseEvent, id: string) => void,
  handleMouseEnter: (e: MouseEvent, id: string) => void,
  handleMouseOnClick: (e: MouseEvent, id: string) => void,

  // Const parameters
  padding: number,
  curvature: number,

  // Helper functions
  extractScaleFactor: (referenceNodeValue: number, referenceNodeR: number, scaleType: string) => number,
  getTransformedValue: (value: number, scaleType: string) => number,

) => {

  // Find the root node, as input for the following steps
  const rootNode = entityFieldList.find((node: any) => node.depth === 0);
  if (!rootNode) {
    console.warn('drawBubbleTreemap: No root node found');
    return <></>;
  }

  const rootEntityType: string = rootNode.data.name;

  // The root should be 'impact-type-entity-root', not a specific entity type
  if (rootEntityType === 'grant') {
    return <></>;
  }

  // Validate root structure
  if (rootEntityType !== 'impact-type-entity-root') {
    console.warn(`==> Unexpected root entity type: ${rootEntityType}, expected: impact-type-entity-root`);
  }

  // Ensure root has children
  if (!rootNode.children || rootNode.children.length === 0) {
    console.warn('drawBubbleTreemap: Root node has no children');
    return <></>;
  }

  // 1. Calc data for drawing
  // Calc leaf nodes positions (bubble treemap function)
  const hierarchyRoot_updated = lp(rootNode, padding);
  const leafNodes: any[] = hierarchyRoot_updated.descendants().filter((node: any) => !node.children);
  // Post process: add parents (depth === 1)
  const leafNodeDataList: any = leafNodes.map((nodeData) => {
    // Recursively to find parent node (with depth === 1) name and depth
    let currentNode = nodeData;
    while (currentNode.parent && currentNode.parent.depth !== 1) {
      currentNode = currentNode.parent;
    }
    let parentNodeData: any = {};
    if (currentNode.parent) {
        parentNodeData = {
            name: currentNode.parent.data.name,
            type: currentNode.parent.data.type,
            depth: currentNode.parent.depth, // depth === 1 is the entity type level
        };
    } else {
        parentNodeData = {
            name: 'root\'s root',
            type: '',
            depth: -1, // depth === 1 is the entity type level
        };
    }
    return {
      x: nodeData.x,
      y: nodeData.y,
      r: nodeData.r,
      contourR: nodeData.r + (nodeData.depth - 1) * padding, // Up to the outer contour of the impact type
      data: {
        name: nodeData.data.name,
        value: nodeData.data.value,
      },
      'parent_entity_type': parentNodeData.name,
      // Broader topics inside the impact type, from the top level down (without the root and the type itself)
      ancestors: nodeData.ancestors().slice(1).reverse().slice(2).map((node: any) => node.data.name),
    };

  });
  // All impact types and leaf nodes give the same scale, so the first leaf node is used
  // (of the first selected impact type that has data).
  const exampleImpactType = selectedImpactTypeList.find(type => leafNodeDataList.some((node: any) => node.parent_entity_type === type));
  const leafNodeList_ImpactType = leafNodeDataList.filter((node: any) => node.parent_entity_type === exampleImpactType);
  if (leafNodeList_ImpactType.length === 0) {
    console.error(`No leaf nodes found for the selected impact types: ${selectedImpactTypeList}`);
    console.error('Available parent_entity_types:', Array.from(new Set(leafNodeDataList.map((n: any) => n.parent_entity_type))));
    return <></>;
  }
  const exampleNode = leafNodeList_ImpactType[0];
  const value = exampleNode.data.value;
  const r = exampleNode.r;
  const leafNodeSizeScale = extractScaleFactor(value, r, leafNodeSizeScaleType);

  // Calc contour paths (bubble treemap function)
  const contourListData = contourHierarchy(hierarchyRoot_updated, padding, curvature);

  const bubbleTreemapEntityGroupList: MainViewTypes.BubbleTreemapEntityTypeGroup[] = [];
  const bubbleTreemapGeometryGroup: MainViewTypes.BubbleTreemapGeometryGroup[] = [];
  const entityList = selectedImpactTypeList;
  _.forEach(entityList, (impactType, idx) => {
    if (selectedImpactTypeList.includes(impactType)) {
      // Filter element in this group
      const leafNodeList_ImpactType = leafNodeDataList.filter((node: any) => node.parent_entity_type === impactType);
      const contourList_ImpactType = contourListData.filter(contour => contour.parent_entity_type === impactType);

      // Find entity type force-directed graph node position
      const entityTypeGraph_NodePosition = updatedEntityFieldData.find(entity => entity.name === impactType);

      // Generate JSX element
      if ((leafNodeList_ImpactType.length > 0) && (contourList_ImpactType.length > 0) && (entityTypeGraph_NodePosition)) {
        // Draw leaf node
        const leafNodeElementList: JSX.Element[] = leafNodeList_ImpactType.map((node: any, idx: number) => {
          // Set text label
          let textInfo: string = node.data.name;

          // Set fill color
          let fill = 'url(#leaf-node-fill)';
          if (highlightedNode.grantFieldID === node.data.name && highlightedNode.grantFieldName === impactType) {
            fill = 'url(#leaf-node-fill-predict)';
          } else if (highlightedNode.grantFieldID === '' && highlightedNode.grantFieldName === '') {
            fill = 'url(#leaf-node-fill)';
          } else {
            fill = 'none';
          }

          let opacity = 1;
          if (isShowLeafNode === false) {
            opacity = 0;
          }

          return (
            <g key={`leaf-node-${node.data.name}-${impactType}`} id={`leaf-node-${node.data.name}-${impactType}`}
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
              />
              <text x={node.x} y={node.y} dy=".35em" textAnchor="middle" fill="white" style={{ fontSize: 'var(--t-svg-leaf-label-size)' }}>
                {textInfo}
              </text>
            </g>
          );
        });
        // Draw contour
        let fill = 'url(#counter-node-fill)';
        if (highlightedNode.grantFieldName === impactType) {
          fill = 'url(#counter-node-fill-predict)';
        } else if (highlightedNode.grantFieldID === '' && highlightedNode.grantFieldName === '') {
          fill = 'url(#counter-node-fill)';
        } else {
          fill = 'none';
        }
        const contourElementList: JSX.Element[] = contourList_ImpactType.map((arc, idx) => (
          <path key={`${idx}`} id={`${idx}`} d={arc.d} transform={arc.transform}
            fill={fill}
            fillOpacity={0.5}
            stroke="white" strokeWidth={1}  strokeOpacity={1}
          />
        ));

        // Draw current impact type bubble treemap group
        // Set position transformation for each impact type node's text label
        const centerX: number = _.meanBy(leafNodeList_ImpactType, 'x');
        const centerY: number = _.meanBy(leafNodeList_ImpactType, 'y');
        let dx = 0;
        let dy = 0;

        // For the layout optimization: the group relative to its center
        const outline: MainViewTypes.Circle[] = leafNodeList_ImpactType.map((node: any) => ({ x: node.x - centerX, y: node.y - centerY, r: node.contourR }));
        const { x, y, r } = d3.packEnclose(outline);

        // Update JSX element
        bubbleTreemapEntityGroupList.push({
          entityType: impactType,
          JSXElement: (
            <g
              ref={(el) => groupRefs.current && (groupRefs.current[impactType] = el)}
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
              <text id={`bubble-treemap-text-label-${impactType}`} transform={`translate(${centerX + dx}, ${centerY + dy})`} style={{ fontSize: 'var(--t-svg-entity-label-size)' }} fill="#404040">{impactType}</text>
            </g>
          ),
          center: {
            x: centerX,
            y: centerY,
          },
          circumscribedCircle: { x, y, r },
          bubbles: leafNodeList_ImpactType.map((node: any) => ({ x: node.x - centerX, y: node.y - centerY, r: node.r })),
        });

        // Update geometry group
        bubbleTreemapGeometryGroup.push({
          entityType: impactType,
          center: {
            x: centerX,
            y: centerY,
          },
          impactType: impactType,
          contourList_ImpactType_Data: contourList_ImpactType,
          leafNodeList_ImpactType_Data: leafNodeList_ImpactType,
        });
      } else {
        bubbleTreemapEntityGroupList.push(
          {
            entityType: impactType,
            JSXElement: (
              // Its transform is updated later with the force-directed result
              <g key={impactType} id={impactType}></g>  // Empty element group
            ),
            center: {
              x: 0,
              y: 0,
            }
          }
        );
        bubbleTreemapGeometryGroup.push({
          entityType: impactType,
          center: {
            x: 0,
            y: 0,
          },
          impactType: impactType,
          contourList_ImpactType_Data: [],
          leafNodeList_ImpactType_Data: [],
        });
      }
    }
  });

  // Init edge bundling data (record leaf node positions)
  const leafNodePositions: MainViewTypes.LeafNodePosition[] = [];
  leafNodeDataList.forEach((leafNodeData: any) => {
    leafNodePositions.push({
      x: leafNodeData.x,
      y: leafNodeData.y,
      r: leafNodeData.r,
      data: {
        name: leafNodeData.data.name,
        value: leafNodeData.data.value,
        entityType: leafNodeData.parent_entity_type,
        ancestors: leafNodeData.ancestors,
      },
    });
  });

  return {
    bubbleTreemapEntityGroupList,
    bubbleTreemapGeometryGroup,
    leafNodePositions,
    leafNodeSizeScale,
    leafNodeSizeScaleType
  };
};
