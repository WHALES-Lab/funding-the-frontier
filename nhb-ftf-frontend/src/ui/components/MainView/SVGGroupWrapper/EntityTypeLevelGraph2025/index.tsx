import { FunctionComponent as FC, useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux'; // To call Action Creators
import { bindActionCreators } from 'redux';
import { State, actionCreators } from '../../../../../state';
import './index.scss';
import * as d3 from 'd3';
import * as _ from 'lodash';

import { MainViewTypes } from '../../../../../types/data';

// Helper functions
// Seeded random number generator for consistent layout results
const createSeededRandom = (seed: number) => {
  let state = seed;
  return () => {
      // Linear congruential generator (LCG)
      state = (state * 1664525 + 1013904223) % Math.pow(2, 32);
      return state / Math.pow(2, 32);
  };
};

interface EntityTypeLevelGraph2025Props {
  entityTypeGraphData: MainViewTypes.EntityTypeGraphData;
  selectedImpactTypeList: string[];
  impactType: string;
}

const EntityTypeLevelGraph2025: FC<EntityTypeLevelGraph2025Props> = (props) => {

  const { entityTypeGraphData, selectedImpactTypeList, impactType } = props;

  const dispatch = useDispatch();
  const {
    updateIsEntityTypeGraphFinished,
    updateEntityTypeLayoutData,

    setShowEntityTypeLevelGraph,
    setShowEntityFieldLevelGraph,
  } = bindActionCreators(actionCreators, dispatch);

  // Data reducer

  // UI reducer
  const svgSize: MainViewTypes.SVGSize = useSelector((state: State) => state.uiReducer?.svgSize) as MainViewTypes.SVGSize;

  const calculateForceDirectedLayout = (inputData: {
    nodes: MainViewTypes.EntityTypeNode[];
    links: MainViewTypes.EntityTypeLink[];
  }, seed: number = 42) => {
    // Fixed seed (42) so the layout is the same every time.

    if (!inputData || !inputData.nodes || inputData.nodes.length === 0) {
        return {
            nodes: [],
            nodeDirections: {},
            nodeDistances: {},
            nodeDirectionsDegrees: {},
            normalizedDistances: {}
        };
    }

    // Create seeded random function
    const seededRandom = createSeededRandom(seed);

    // Initialize nodes with seeded random positions
    const initializedNodes = inputData.nodes.map(node => ({
        ...node,
        x: seededRandom() * 800,
        y: seededRandom() * 800,
    }));

    // Find and fix grant node position at center
    const grantNode = initializedNodes.find(node => node.id === 'grant');
    if (grantNode) {
        grantNode.fx = svgSize.width / 2;
        grantNode.fy = svgSize.height / 2;
    }

    // Initialize links
    const initializedLinks = inputData.links.map(link => ({
        ...link,
        source: initializedNodes.find(n => n.id === link.source.id) || initializedNodes[0],
        target: initializedNodes.find(n => n.id === link.target.id) || initializedNodes[0],
    }));

    // Calculate max values for normalization
    const maxLinkValue = inputData.links.length
        ? Math.max(...inputData.links.map(l => l.value))
        : 1;

    // Create simulation
    const simulation = d3.forceSimulation(initializedNodes)
        .force('link', d3.forceLink(initializedLinks)
            .id((d: any) => (d as MainViewTypes.EntityTypeNode).id)
            .distance(link => {
                if (link.source.id === 'grant') {
                    return 300; // Base distance from grant node
                } else {
                    return 320;
                }
            })
            .strength(link => {
              // Normalize link strength based on value
              if (inputData.nodes.length >= 3) {
                return 1 - Math.pow((link.value / maxLinkValue), 0.3);
              } else {
                return 0.3; // Deal with: when users only select one impact type.
              }
            })
        )
        .force('charge', d3.forceManyBody().strength(node => {
            // Adjust repulsion based on num_doc
            const baseStrength = -22.5;
            const scalingFactor = 0.17;
            // @ts-ignore
            return baseStrength - (node.num_doc * scalingFactor);
        }))
        .force('center', d3.forceCenter(svgSize.width / 2, svgSize.height / 2))
        .alphaDecay(0.1)
        .force('collide', d3.forceCollide().radius(18)); // Deal with: when users only select one impact type.

    // Run simulation to completion without animation
    // Run for enough ticks to ensure convergence
    for (let i = 0; i < 300; ++i) {
        simulation.tick();
    }

    // Stop the simulation
    simulation.stop();

    // Post-simulation: Calculate directions and distances from grant node
    const nodeDirections: { [nodeId: string]: number } = {};
    const nodeDirections_ray_unit_vectors: { [nodeId: string]: number[] } = {};
    const nodeDistances: { [nodeId: string]: number } = {};
    const nodeDirectionsDegrees: { [nodeId: string]: number } = {};
    const normalizedDistances: { [nodeId: string]: number } = {};

    const grantNodeFinal = simulation.nodes().find(n => n.id === 'grant');

    if (grantNodeFinal) {
        const distances: number[] = [];

        // First pass: calculate all distances to find max for normalization
        simulation.nodes().forEach(node => {
            if (node.id !== 'grant' && node.x !== undefined && node.y !== undefined) {
                const dx = node.x - grantNodeFinal.x!;
                const dy = node.y - grantNodeFinal.y!;
                const distance = Math.sqrt(dx * dx + dy * dy);
                distances.push(distance);
            }
        });

        const maxDistance = Math.max(...distances);
        const minDistance = Math.min(...distances);

        // Second pass: calculate directions, distances, and normalized values
        simulation.nodes().forEach(node => {
            if (node.id !== 'grant' && node.x !== undefined && node.y !== undefined) {
                // Calculate direction (angle in radians)
                const dx = node.x - grantNodeFinal.x!;
                const dy = node.y - grantNodeFinal.y!;
                const angle = Math.atan2(dy, dx);
                nodeDirections[node.id] = angle;

                // Calculate ray unit vector
                nodeDirections_ray_unit_vectors[node.id] = [Math.cos(angle), Math.sin(angle)];

                // Convert to degrees
                nodeDirectionsDegrees[node.id] = (angle * 180) / Math.PI;

                // Calculate distance
                const distance = Math.sqrt(dx * dx + dy * dy);
                nodeDistances[node.id] = distance;

                // Normalize distance to 0-1 range
                normalizedDistances[node.id] = maxDistance > minDistance
                    ? (distance - minDistance) / (maxDistance - minDistance)
                    : 0;
            }
        });
    }

    return {
        nodes: simulation.nodes(),
        nodeDirections,        // Angles in radians
        nodeDirections_ray_unit_vectors, // Ray unit vectors
        nodeDistances,         // Absolute distances
        nodeDirectionsDegrees, // Angles in degrees
        normalizedDistances    // Distances normalized to 0-1 range
    };
  };

  const useEntityTypeLayoutCalculation = (
    entityTypeGraphData: MainViewTypes.EntityTypeGraphData,
    selectedImpactTypeList: string[],
    impactType: string
  ) => {

    const [entityTypeLayoutData, setEntityTypeLayoutData] = useState<any>(null);
    const [updatedEntityFieldData, setUpdatedEntityFieldData] = useState<any>(null);

    useEffect(() => {
      // Filter entityTypeGraphData, based on selected `impactType` and `selectedImpactTypeList`
      let entityTypeGraph_InputData: {
        nodes: MainViewTypes.EntityTypeNode[];
        links: MainViewTypes.EntityTypeLink[];
      } = entityTypeGraphData[impactType];
      const entityTypeList = _.cloneDeep(selectedImpactTypeList);
      entityTypeList.push('grant');
      let nodesFiltered = entityTypeGraph_InputData?.nodes.filter((node: MainViewTypes.EntityTypeNode) => entityTypeList.includes(node.id));
      let linksFiltered = entityTypeGraph_InputData?.links.filter((link: MainViewTypes.EntityTypeLink) => entityTypeList.includes(link.source.id) && entityTypeList.includes(link.target.id));
      entityTypeGraph_InputData = {
          nodes: nodesFiltered,
          links: linksFiltered,
      };

      const layoutResult = calculateForceDirectedLayout(entityTypeGraph_InputData, 42);

      const updatedEntityFieldData = layoutResult.nodes;

      setEntityTypeLayoutData(layoutResult);
      setUpdatedEntityFieldData(updatedEntityFieldData);
    }, [entityTypeGraphData, selectedImpactTypeList, impactType]);

    return { entityTypeLayoutData, updatedEntityFieldData };
  };

  // Reset flag when inputs change
  useEffect(() => {
    updateIsEntityTypeGraphFinished(false);
  }, [entityTypeGraphData, selectedImpactTypeList, impactType, updateIsEntityTypeGraphFinished]);

  const { entityTypeLayoutData } = useEntityTypeLayoutCalculation(entityTypeGraphData, selectedImpactTypeList, impactType);

  useEffect(() => {
    if (entityTypeLayoutData) {
      // Data reducer
      updateEntityTypeLayoutData(entityTypeLayoutData);

      // UI reducer
      updateIsEntityTypeGraphFinished(true);
      setShowEntityTypeLevelGraph(true);
      setShowEntityFieldLevelGraph(true);
    }
  }, [entityTypeLayoutData, updateEntityTypeLayoutData, updateIsEntityTypeGraphFinished]);

  let entityTypeLevelGraph: JSX.Element = <></>;
  if (entityTypeLayoutData) {
    // Hidden (opacity 0): drawn only to check the layout
    entityTypeLevelGraph = <g id="entity-type-level-graph-2025" opacity={0}>
      {entityTypeLayoutData.nodes.map((node: MainViewTypes.EntityTypeNode) => (
        <g key={node.id} id={`entity-type-node-${node.id}`}>
          <circle cx={node.x} cy={node.y} r={10} />
          <text x={node.x} y={node.y} textAnchor="middle" dominantBaseline="middle">
            {node.id}
          </text>
        </g>
        ))}
      {
          // Generate links from `grant` to other nodes
          entityTypeLayoutData.nodes
            .filter((node: MainViewTypes.EntityTypeNode) => node.id !== 'grant')
            .map((node: MainViewTypes.EntityTypeNode) => {
              const grantNode = entityTypeLayoutData.nodes.find((n: MainViewTypes.EntityTypeNode) => n.id === 'grant');
              return (
                <g key={`link-grant-to-${node.id}`}>
                  <line
                    x1={grantNode?.x}
                    y1={grantNode?.y}
                    x2={node.x}
                    y2={node.y}
                    stroke="#999"
                    strokeWidth={1}
                    strokeOpacity={0.6}
                  />
                </g>
              );
            })
        }
    </g>;
  }

  return (
    <>
      {entityTypeLevelGraph}
    </>
  );
};
export default EntityTypeLevelGraph2025;
