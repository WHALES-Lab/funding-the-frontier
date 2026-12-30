import { FunctionComponent as FC } from 'react';
import { useSelector, useDispatch } from 'react-redux'; // To call Action Creators
import { bindActionCreators } from 'redux';
import { State, actionCreators } from '../../../../../state';
import * as d3 from 'd3';
import _ from 'lodash';
import './index.scss';

import { MainViewTypes } from '../../../../../types/data';
import { GrantGlyphType, CitationFlowType } from '../../../../../types/data.global';

import PredictionGlyph from '../GrantGlyph/PredictionGlyph';
import ImpactCountGlyph from '../GrantGlyph/ImpactCountGlyph';
import RCIGlyph from '../GrantGlyph/RCIGlyph';

// Glyph style: read from uiReducer > glyphStyle (see the component below)

interface GlyphGroupProps {
  glyphData: any[];
  entityFieldGraphData: any;
  predictionData: MainViewTypes.PredictionResult;
  circleData: any[];
}

const GlyphGroup: FC<GlyphGroupProps> = (props) => {

  const {
    glyphData,
    predictionData,
    circleData
  } = props;

  const dispatch = useDispatch();
  const {
    isShowWordle,
    updateWordlePosition,
    updateWordleEntity,

    onClickGrantFieldNode,
    updateHighlightedGrantFieldID,
    onClickImpactFieldNode,
    updateSelectedImpactEntityField,
    isShowLeafNode,

    isShowHistoricalFlow,
    isShowPredictionFlow,
  } = bindActionCreators(actionCreators, dispatch);

  // Data reducer
  const predictionSearchResult: MainViewTypes.PredictionSearchResult = useSelector((state: State) => state.dataReducer?.predictionSearchResult) as MainViewTypes.PredictionSearchResult;

  // UI reducer
  const isShowHistoricalGraph = useSelector((state: State) => state.uiReducer?.isShowHistoricalGraph) as boolean;
  const isShowPredictionGraph = useSelector((state: State) => state.uiReducer?.isShowPredictionGraph) as boolean;
  const highlightedGrantFieldID: string = useSelector((state: State) => state.uiReducer?.highlightedGrantFieldID) as string;
  const glyphStyle: MainViewTypes.GlyphStyle = useSelector((state: State) => state.uiReducer?.glyphStyle) as MainViewTypes.GlyphStyle;
  const impactType: string = useSelector((state: State) => state.uiReducer?.impactType) as string;
  const citationFlowType: string = useSelector((state: State) => state.uiReducer?.citationFlowType) as string;
  const glyphType: string = useSelector((state: State) => state.uiReducer?.grantGlyphType) as string;

  // Prediction result

  // Filter prediction result
  // Use the topK fieldIDs
  let predictionResult_SearchTerm: any[] = [];
  if ((predictionSearchResult.entity === '') || (predictionSearchResult.fieldIDList.length === 0)) {
    // Pass
  } else {
    if (citationFlowType === CitationFlowType.PREDICTION) {
      const parts = impactType.split('_');
      const impactTypeRefined = parts.slice(0, 2).join('_');

      if (predictionData[impactTypeRefined] && predictionData[impactTypeRefined][predictionSearchResult.entity]) {
        predictionResult_SearchTerm = predictionData[impactTypeRefined][predictionSearchResult.entity].filter((fieldIDData: MainViewTypes.PredictionEntityFieldIDUnit) => predictionSearchResult.fieldIDList.includes(fieldIDData.field_id));
      }

    } else {
      // Pass. Do nothing of historical flow
    }
  }

  // The search currently matches all field_name values at the current level

  // Prediction result

  // Set global style parameters
  // Glyph size and r
  const glyphParameterDict = {
    glyphR: glyphStyle.glyphMaxR, // Unified glyph size (not scaled by total_impact)
    minR_Ratio: glyphStyle.minR_Ratio,
    RDifference_Ratio: glyphStyle.RDifference_Ratio,  // Value range is between [minR_Ratio, minR_Ratio + RDifference_Ratio]
  };
  const directImpact_RRange = [
    (glyphParameterDict.minR_Ratio.directImpact) * glyphParameterDict.glyphR,
    (glyphParameterDict.minR_Ratio.directImpact + glyphParameterDict.RDifference_Ratio.directImpact) * glyphParameterDict.glyphR
  ];
  const indirectImpact_RRange = [
    (glyphParameterDict.minR_Ratio.indirectImpact) * glyphParameterDict.glyphR,
    (glyphParameterDict.minR_Ratio.indirectImpact + glyphParameterDict.RDifference_Ratio.indirectImpact) * glyphParameterDict.glyphR
  ];

  // Not implemented (options: dimension reduction, or grant typology similarity)

  // Glyph size scale
  const glyphSizeScaleAttr = 'funding_usd'; // 'num_grant', 'funding_usd'
  const glyphRRangeRatio = glyphStyle.glyphRRangeRatio;
  const glyph_SizeScale = d3.scaleSymlog() // scaleLinear, scaleSymlog
    .domain([Math.min(...glyphData.map(d => d[glyphSizeScaleAttr])), Math.max(...glyphData.map(d => d[glyphSizeScaleAttr]))])
    .range([glyphRRangeRatio.min, glyphRRangeRatio.max]);

  // For grant center node size
  const centerGrantNode_MaxMin = [Math.min(...glyphData.map(d => d['num_grant'])), Math.max(...glyphData.map(d => d['num_grant']))];

  // Axis in RCI glyph
  const attrList_RCIGlyph = {
    basicAttr: ['num_grant', 'funding_usd'],
    directImpact: ['RCI_num_paper', 'RCI_num_hit_paper', 'RCI_num_disruptive_paper', 'RCI_num_patent', 'RCI_num_clinical_trial'],
    indirectImpact: ['RCI_num_citing_patent', 'RCI_num_citing_clinical_trial', 'RCI_num_citing_policy', 'RCI_num_citing_newsfeed'],
  };
  // The RCI glyph scale is global (all axes share one scale), but the impact count glyph scale is local (each axis has its own scale)
  const getGlobalScale = (attributes: string[], RCIGlyphData: any, RRange: number[]) => {
    let allValues: any = d3.merge(RCIGlyphData.map((item: any) => attributes.map((attr: any) => item[attr])));
    let [globalMin, globalMax] = d3.extent(allValues);
    const scale = d3.scaleLinear()
        // @ts-ignore
        .domain([globalMin, globalMax])
        .range(RRange);
    return scale;
  };
  const RCIGlyph_allAttributes = [...attrList_RCIGlyph.basicAttr, ...attrList_RCIGlyph.directImpact, ...attrList_RCIGlyph.indirectImpact];
  const RCIGlyphData = glyphData.map(item => {
    let newItem: any = {};
    RCIGlyph_allAttributes.forEach(attr => {
      if (item.hasOwnProperty(attr)) {
        newItem[attr] = item[attr];
      }
    });
    return newItem;
  });
  const scaleRDict_RCIGlyph = {
    basicAttr: '',
    directImpact: getGlobalScale(attrList_RCIGlyph.directImpact, RCIGlyphData, directImpact_RRange),
    indirectImpact: getGlobalScale(attrList_RCIGlyph.indirectImpact, RCIGlyphData, indirectImpact_RRange),
  };

  // Axis in ImpactCount glyph
  const attrList_ImpactCountGlyph = {
    basicAttr: ['num_grant', 'funding_usd'],
    directImpact: ['num_paper', 'num_hit_paper', 'num_disruptive_paper', 'num_patent', 'num_clinical_trial'],
    indirectImpact: ['num_citing_patent', 'num_citing_clinical_trial', 'num_citing_policy', 'num_citing_newsfeed']
  };
  // Calc scale (R direction)
  // Use the same directImpact_RRange and indirectImpact_RRange as RCI glyph
  const getImpactCountScaleDict = (attributes: string[], ImpactCountGlyphData: any, RRange: number[]) => {
    return _.mapValues(_.keyBy(attributes), key => {
      const values = _.map(ImpactCountGlyphData, (d: any) => d[key]);
      return d3.scaleLinear()
        .domain([_.min(values), _.max(values)])
        .range(RRange);
    });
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
  const scaleRDict_ImpactCountGlyph = {
    basicAttr: '',
    directImpact: getImpactCountScaleDict(attrList_ImpactCountGlyph.directImpact, ImpactCountGlyphData, directImpact_RRange),
    indirectImpact: getImpactCountScaleDict(attrList_ImpactCountGlyph.indirectImpact, ImpactCountGlyphData, indirectImpact_RRange),
  };

  // Both glyph modes use the impact count node position as the initial position.

  // Draw glyph list

  // Preprocess prediction result: add all value together (note: a grant may be added twice, but this is not handled for now)
  const grantFieldPredictedSumList: any[] = [];
  predictionResult_SearchTerm.forEach(fieldIDData => {
    const fieldID_GrantField_List = fieldIDData.df_GrantField_numGrant_topK_prediction;

    fieldID_GrantField_List.forEach((grantFieldData: any) => {
      const grantFieldID = grantFieldData.grant_field_id;
      const numGrant = grantFieldData.num_grant;

      const existingGrantField = _.find(grantFieldPredictedSumList, { grant_field_id: grantFieldID });

      if (existingGrantField) {
        existingGrantField.num_grant += numGrant;
      } else {
        grantFieldPredictedSumList.push({
          grant_field_id: grantFieldID,
          num_grant: numGrant
        });
      }
    });
  });

  // Function for interactions
  const handleMouseLeave = (e: MouseEvent, id: string) => {

    // Hide wordle
    isShowWordle(false);
  };
  const handleMouseEnter = (e: MouseEvent, id: string) => {
    const parts = id.split('-');
    const fieldID: string = parts[2];

    // Show wordle
    isShowWordle(true);
    updateWordlePosition({
      left: e.clientX + 24,
      top: e.clientY + 24,
    });
    updateWordleEntity({
      // Impact type (direct/indirect): just use the state variable impactType
      entity: 'grant',
      fieldID: fieldID,
    });
  };

  let glyphElementList: JSX.Element[] = circleData.map((d, i) => {
    const fieldID: string = d.grant_field_code;
    const scale = glyph_SizeScale(d[glyphSizeScaleAttr]);

    let predictionData;
    predictionData = _.find(grantFieldPredictedSumList, { grant_field_id: fieldID });
    if (!predictionData) {
      predictionData = {};
    }

    let glyphElement: JSX.Element = <></>;
    if (citationFlowType === CitationFlowType.PREDICTION) {
      glyphElement = <PredictionGlyph
        key={`Prediction-${i}`}
        id={i}
        grantGroupName={d.grant_field_code}
        glyphDataHistorical={d}
        glyphDataPredicted={predictionData}
        glyphStyle = {glyphStyle}
        centerGrantNode_MaxMin = {centerGrantNode_MaxMin}
                      />;
    } else { // CitationFlowType.HISTORICAL
      glyphElement = (glyphType === GrantGlyphType.RCIGLYPH) ? <RCIGlyph
        key={`RCI-${i}`}
        id={i}
        grantGroupName={d.grant_field_code}
        glyphDataHistorical={d}
        glyphDataPredicted={predictionData}
        attributeScale = {scaleRDict_RCIGlyph}
        attributeNameDict = {attrList_RCIGlyph}
        glyphParameterDict={glyphParameterDict}
        glyphStyle = {glyphStyle}
        centerGrantNode_MaxMin={centerGrantNode_MaxMin}
                                                                />
                                                                : <ImpactCountGlyph
                                                                    key={`ImpactCount-${i}`}
                                                                    id={i}
                                                                    grantGroupName={d.grant_field_code}
                                                                    glyphDataHistorical={d}
                                                                    glyphDataPredicted={predictionData}
                                                                    scaleRDict = {scaleRDict_ImpactCountGlyph}
                                                                    attributeNameDict = {attrList_ImpactCountGlyph}
                                                                    glyphStyle = {glyphStyle}
                                                                    centerGrantNode_MaxMin={centerGrantNode_MaxMin}
                                                                />;
    }
    return (
      <g key={`${i}-${d.grant_field_code}`} id={`leaf-node-${d.grant_field_code}-${impactType}`}
        className="grant-field-glyph"
        transform={`translate(${d.x ?? 0}, ${d.y ?? 0}), scale(${scale})`} // No position before the first step of the force layout

        opacity={ ((highlightedGrantFieldID === 'all') || (highlightedGrantFieldID === '') || (d.grant_field_code === highlightedGrantFieldID)) ? 1: 0.15 }
        filter={ ((highlightedGrantFieldID === 'all') || (highlightedGrantFieldID === '') || (d.grant_field_code === highlightedGrantFieldID)) ? 'url(#shadow)': 'none' }

        onMouseEnter={(e) => {
          const id = e.currentTarget.id;
          handleMouseEnter(e as unknown as MouseEvent, id);
        }}
        onMouseLeave={(e) => {
          const id = e.currentTarget.id;
          handleMouseLeave(e as unknown as MouseEvent, id);
        }}
        onClick={() => {

          if (isShowPredictionGraph) {
            return;
          } else if (isShowHistoricalGraph) {
            // Unclick the node - deselect
            if (highlightedGrantFieldID === d.grant_field_code) {
              // Update UI reducer (to highlight links)
              onClickGrantFieldNode({
                grantFieldID: '',
                grantFieldName: '',
                impactType: impactType,
              });
              // Clear highlighted impact field node
              onClickImpactFieldNode({
                impactType: '',
                impactEntity: '',
                impactFieldID: '',
              });
              // Also clear the selected impact field (used by the word cloud and the Impact Entity View)
              updateSelectedImpactEntityField({});

              // Update CSS in leaf node
              isShowLeafNode(true);

              // Show citation flow
              isShowHistoricalFlow(false);
              isShowPredictionFlow(false);

              // Update useState (to change opacity of other nodes)
              updateHighlightedGrantFieldID('all');
              return;
            } else {
              // Update UI reducer (to highlight links)
              onClickGrantFieldNode({
                grantFieldID: d.grant_field_code,
                grantFieldName: d.grant_field_code,
                impactType: impactType,
              });
              // Clear highlighted impact field node
              onClickImpactFieldNode({
                impactType: '',
                impactEntity: '',
                impactFieldID: '',
              });
              // Also clear the selected impact field (used by the word cloud and the Impact Entity View)
              updateSelectedImpactEntityField({});

              // Update CSS in leaf node
              isShowLeafNode(false);

              // Show citation flow
              isShowHistoricalFlow(true);
              isShowPredictionFlow(false);

              // Update useState (to change opacity of other nodes)
              updateHighlightedGrantFieldID(d.grant_field_code);
            }
          }
        }}
      >
        {glyphElement}
      </g>
    );
  });

  return (
    <g id="grant-glyph-g" className="grant-glyph-g">
      {glyphElementList}
    </g>
  );
};

export default GlyphGroup;
