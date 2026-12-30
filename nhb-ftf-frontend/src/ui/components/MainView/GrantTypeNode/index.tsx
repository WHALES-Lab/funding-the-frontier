import { FunctionComponent as FC, useEffect, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux'; // To call action creators
import { bindActionCreators } from 'redux';
import { State, actionCreators } from '../../../../state';
import * as d3 from 'd3';
import _ from 'lodash';
import './index.scss';

import { forceSimulation } from 'd3-force';

import GlyphGroup from './GlyphGroup';

import { MainViewTypes } from '../../../../types/data';
import { CitationFlowType } from '../../../../types/data.global';

interface GrantTypeNodeProps {
  glyphDataAll: any[];
  entityFieldGraphData: any;
  predictionData: MainViewTypes.PredictionResult;
}

const GrantTypeNode: FC<GrantTypeNodeProps> = (props) => {

  const {
    glyphDataAll,
    entityFieldGraphData,
    predictionData,
  } = props;

  const dispatch = useDispatch();
  const {
    updateGrantFieldNodePosition,
    setShowEntityFieldLevelGraph,
    setShowEntityTypeLevelGraph,
    isShowHistoricalFlow,
    isShowPredictionFlow,
  } = bindActionCreators(actionCreators, dispatch);

  // Data reducer
  const entityTypeLayoutData: any = useSelector((state: State) => state.dataReducer?.entityTypeLayoutData) as any;
  const updatedEntityFieldDataRaw: any[] = useSelector((state: State) => state.dataReducer?.entityFieldGraph_InputData) as any[];
  const updatedEntityFieldData = _.cloneDeep(updatedEntityFieldDataRaw);

  // UI reducer
  const glyphStyle = useSelector((state: State) => state.uiReducer?.glyphStyle) as MainViewTypes.GlyphStyle;
  const isEntityTypeGraphFinished: boolean = useSelector((state: State) => state.dataReducer?.isEntityTypeGraphFinished) as boolean;
  const impactType: string = useSelector((state: State) => state.uiReducer?.impactType) as string;
  const citationFlowType: string = useSelector((state: State) => state.uiReducer?.citationFlowType) as string;
  const impactStatisticsTypeList: string[] = useSelector((state: State) => state.uiReducer?.impactStatisticsTypeList) as string[];
  const topKNodes: number = useSelector((state: State) => state.uiReducer?.topKField) as number;

  // Filter topK grant field nodes: filter glyphDataAll (already ranked by funding_usd from backend)
  const glyphData = glyphDataAll.slice(0, topKNodes);
  // Get `impactTypeRefined` for following use
  const parts = impactType.split('_');
  const impactTypeRefined = parts.slice(0, 2).join('_');

  // Get grant type node position
  const grantTypeNodeData = entityTypeLayoutData['nodes'].find((node: MainViewTypes.EntityTypeNode) => node.id === 'grant');
  const grantTypeNodeX = grantTypeNodeData?.x || 0;
  const grantTypeNodeY = grantTypeNodeData?.y || 0;

  // Set global style parameters
  // Glyph size and r
  const glyphParameterDict = {
    glyphR: glyphStyle.glyphMaxR, // Unified glyph size (not scaled by total_impact)
    minR_Ratio: glyphStyle.minR_Ratio,
    RDifference_Ratio: glyphStyle.RDifference_Ratio,  // Value range is [minR_Ratio, minR_Ratio + RDifference_Ratio]
  };

  // Based on dimension reduction (t-SNE x, y)
  const grantGlyphGroupR = glyphStyle.grantGlyphGroupR;

  // Glyph size scale
  const glyphSizeScaleAttr = 'funding_usd'; // 'num_grant', 'funding_usd'
  const glyphRRangeRatio = glyphStyle.glyphRRangeRatio;
  const glyph_SizeScale = d3.scaleSymlog() // scaleLinear, scaleSymlog
    .domain([Math.min(...glyphData.map(d => d[glyphSizeScaleAttr])), Math.max(...glyphData.map(d => d[glyphSizeScaleAttr]))])
    .range([glyphRRangeRatio.min, glyphRRangeRatio.max]);

  // Axis in ImpactCount glyph
  const attrList_ImpactCountGlyph = {
    basicAttr: ['num_grant', 'funding_usd'],
    directImpact: ['num_paper', 'num_hit_paper', 'num_disruptive_paper', 'num_patent', 'num_clinical_trial'],
    indirectImpact: ['num_citing_patent', 'num_citing_clinical_trial', 'num_citing_policy', 'num_citing_newsfeed']
  };
  const ImpactCountGlyph_allAttributes = [...attrList_ImpactCountGlyph.basicAttr, ...attrList_ImpactCountGlyph.directImpact, ...attrList_ImpactCountGlyph.indirectImpact];
  const ImpactCountGlyphData = glyphData.map(item => {
    let newItem: any = {};
    ImpactCountGlyph_allAttributes.forEach(attr => {
      if (item.hasOwnProperty(attr)) {
        newItem[attr] = item[attr];
      }
    });
    return newItem;
  });

  // Both glyph modes use the impact count node position as the initial position.
  const glyphPositionXYScale = {
    x: d3.scaleLinear()
            .domain([Math.min(...ImpactCountGlyphData.map(d => d.tsne_x)), Math.max(...ImpactCountGlyphData.map(d => d.tsne_x))])
            .range([-(grantGlyphGroupR - glyphParameterDict.glyphR), (grantGlyphGroupR - glyphParameterDict.glyphR)]),
    y: d3.scaleLinear()
            .domain([Math.min(...ImpactCountGlyphData.map(d => d.tsne_y)), Math.max(...ImpactCountGlyphData.map(d => d.tsne_y))])
            .range([-(grantGlyphGroupR - glyphParameterDict.glyphR), (grantGlyphGroupR - glyphParameterDict.glyphR)])
  };
  const [circleData, setCircleData] = useState(glyphData.map(d => ({
    ...d,
    x: glyphPositionXYScale.x(d.tsne_x),
    y: glyphPositionXYScale.y(d.tsne_y),
    vx: 0, // Make sure the initial velocity is 0
    vy: 0, // Make sure the initial velocity is 0
  })));
  const maxRadius = grantGlyphGroupR;
  const nodePadding = glyphStyle.nodePadding;

  // Adjust node position, avoid overlapping, with border constraint
  // Use the impact count node position as the initial position. Both glyph modes share the same initial position, so when switching glyphs the node position and size stay the same and only the glyph changes -- keep context the same
  useEffect(() => {
    if (isEntityTypeGraphFinished && updatedEntityFieldData) {
      // Get entityType node positions, based on `updatedEntityFieldData`
      const selectedEntityTypeNodePositionList = updatedEntityFieldData.filter((entityData) => impactStatisticsTypeList.includes(entityData.id)).map((entityData) => ({
        entity: entityData.id,
        x: entityData.x,
        y: entityData.y,
      }));

      // Declare attributeForce as a function expression
      // attributeForce(alpha: number): This function calculates a force for each node in circleData based on their attributes. The force is calculated as a vector from the node's position to the position of each "impact entity", scaled by a value (RCIValue). The resultant force is the sum of these vectors. This force is then applied to the node, moving it in the direction of the force.

      // Precompute entity positions to avoid repeated computation
      const entityPositions = selectedEntityTypeNodePositionList.map(entity => ({
        entity: entity.entity,
        x: entity.x - grantTypeNodeX,  // Subtract the grant group's translation from the global coordinates (origin at the SVG top-left corner (0,0))
        y: entity.y - grantTypeNodeY,
      }));

      // Define three weights for three types of force
      // Weights: desired visual proportions (any numbers work; they are normalized below to sum to 1)
      let W_ATTR  = 0.7;  // α: Impact/attributeForce weight
      let W_CONT  = 0.2; // β: containForce weight
      let W_COLL  = 0.1; // γ: collide weight

      // Normalize, and ensure non-negative values
      W_ATTR = Math.max(0, W_ATTR);
      W_CONT = Math.max(0, W_CONT);
      W_COLL = Math.max(0, W_COLL);
      const W_SUM = (W_ATTR + W_CONT + W_COLL) || 1;
      const WA = W_ATTR / W_SUM;   // α
      const WB = W_CONT / W_SUM;   // β
      const WG = W_COLL / W_SUM;   // γ

      const attributeForce = (cool: number) => {
        const kBase = 0.02;                 // Original baseline
        const k = cool * kBase * WA;        // ★ Multiply by α

        const EPS = 1e-6;
        const FMAX = 2.0;             // Clamp the force to prevent spikes

        for (let i = 0; i < circleData.length; i++) {
          const node = circleData[i];

          let fx = 0, fy = 0;

          for (let j = 0; j < entityPositions.length; j++) {
            const entityPos = entityPositions[j];
            const impactEntity = entityPos.entity;

            // Get RCI, falling back to 1 (neutral) if missing
            let RCIValue = 1;
            if (impactTypeRefined === 'direct_impact') {
              RCIValue = (node[`RCI_num_${impactEntity}`] ?? 1);
            } else if (impactTypeRefined === 'indirect_impact') {
              RCIValue = (node[`RCI_num_citing_${impactEntity}`] ?? 1);
            }

            const s = RCIValue - 1;                    // > 0 attracts, < 0 repels
            const dx = entityPos.x - node.x;
            const dy = entityPos.y - node.y;
            const distRaw = Math.hypot(dx, dy) || EPS; // Distance
            const ux = dx / distRaw;
            const uy = dy / distRaw;

            // Core of option B: attraction grows with distance; repulsion decays with distance
            let mag = s >= 0 ? (k * s * distRaw)       // Attract ~ dist
                            : (k * s / distRaw);      // Repel   ~ 1/dist

            // Clamp to avoid numerical blow-up
            if (mag >  FMAX) mag =  FMAX;
            if (mag < -FMAX) mag = -FMAX;

            fx += mag * ux;
            fy += mag * uy;
          }

          // Only change velocity; position is left to the d3 simulation integration
          node.vx += fx;
          node.vy += fy;
        }
      };

      // Force 2: containment force
      // Pull back with a force instead of hard clipping
      const forceContain = (cool: number) => {
        const kcBase = 0.06;            // Pull-back baseline
        const kc = cool * kcBase * WB;      // ★ Multiply by β
        const EDGE_PAD = 4;             // Padding from the circle boundary (pixels)
        const EPS = 1e-6;

        for (const node of circleData) {
          const nodeRadius = glyph_SizeScale(node[glyphSizeScaleAttr]) * glyphParameterDict.glyphR;
          const dx = node.x - 0;  // centerX=0
          const dy = node.y - 0;  // centerY=0
          const d  = Math.hypot(dx, dy) || EPS;

          const dmax = maxRadius - (nodeRadius + EDGE_PAD);
          if (d > dmax) {
            const over = d - dmax;      // Overshoot amount
            const ux = dx / d, uy = dy / d;

            // Nonlinear pull-back: stronger closer to the boundary
            // A linear over term is often not enough, so add a (1 + over/dmax) term here
            let mag = kc * over * (1 + over / (dmax * 0.25));  // 0.25 is tunable (smaller is stiffer)

            // Clamp to avoid momentary spikes
            const MAG_MAX = 5 * WB;         // ★ Clamp scaled by β (optional)
            if (mag > MAG_MAX) mag = MAG_MAX;

            node.vx += -mag * ux;
            node.vy += -mag * uy;

            // Gentle semi-hard clamp (optional): prevents other forces from pushing it further out in the same tick
            const s = dmax / d;
            if (s < 1) {
              // Shrink back only slightly instead of all at once: smoother
              const soft = Math.max(s, 0.98);   // Range of 0.98~1
              node.x *= soft;
              node.y *= soft;
            }
          }
        }
      };

      // Force 3: collision force
      const collideStrengthBase = glyphStyle.collideStrength ?? 0.7;
      const collideStrength = Math.max(0, Math.min(1, collideStrengthBase * WG)); // ★ Multiply by γ
      const collide = d3.forceCollide()
        .strength(collideStrength)
        .radius((d: any) => glyph_SizeScale(d[glyphSizeScaleAttr]) * glyphParameterDict.glyphR + nodePadding)
        .iterations(1);

      const simulation = forceSimulation(circleData)
        .force('attributeForce', attributeForce)
        .force('contain', forceContain)
        .force('collide', collide)
        .alphaDecay(0.1); // Adjust this value to control the number of "ticks". By default, the alpha decay rate is set to 0.0228, which usually results in about 300 "ticks"

      // Add a throttling variable to control the tick update frequency
      let tickCount = 0;
      const updateFrequency = 3; // Update the UI once every 3 ticks to reduce rendering load

      // The three forces (attributeForce, forceContain, collide) only define direction and strength;
      // Alpha cooling / velocity decay schedule their updates centrally here.
      simulation
        .alpha(0.5)  // Restore a reasonable initial alpha value
        .alphaDecay(0.08)  // Moderate decay rate
        .velocityDecay(0.3)  // Add velocity decay to make the animation more stable
        .on('tick', () => {
          // Use throttling to reduce the UI update frequency
          tickCount++;
          if (tickCount % updateFrequency === 0) {
            setCircleData([...simulation.nodes()]);
          }
        })
        .on('end', () => {
          // Update circle position
          const updatedCircleData = [...simulation.nodes()];
          setCircleData(updatedCircleData);

          // setIsDrawGrantTypeNodeFinished can only be set after the grant node positions are stored.
          const updatedGrantNodePositionList: MainViewTypes.GrantNodePosition[] = updatedCircleData.map(d => {
            return {
              grant_field_code: d.grant_field_code,
              x: d.x,
              y: d.y,
              radius: glyph_SizeScale(d[glyphSizeScaleAttr])
            };

          });
          updateGrantFieldNodePosition({
            grantNodePositionList: updatedGrantNodePositionList,
            isDrawGrantTypeNodeFinished: true,
          });

          // UI reducer
          setShowEntityFieldLevelGraph(true);
          setShowEntityTypeLevelGraph(false);
          if (citationFlowType === CitationFlowType.HISTORICAL) {
            isShowHistoricalFlow(true);
            isShowPredictionFlow(false);
          } else if (citationFlowType === CitationFlowType.PREDICTION) {
            isShowHistoricalFlow(false);
            isShowPredictionFlow(true);
          }
        });
    }
  },
    [
      impactStatisticsTypeList,
      updatedEntityFieldDataRaw,
    ]
  );

  return (
    <g id="g-grant-type-node" transform={`translate(${grantTypeNodeX}, ${grantTypeNodeY})`}>
      { isEntityTypeGraphFinished && <GlyphGroup
        glyphData={glyphData}
        entityFieldGraphData={entityFieldGraphData} // For filtering topK grant field nodes, based on impactType
        predictionData={predictionData} // To show prediction result

        circleData={circleData}
                                      />
      }
    </g>
  );
};

export default GrantTypeNode;
