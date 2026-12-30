import { FunctionComponent as FC } from 'react';
import { useSelector } from 'react-redux'; // To call action creators
import { State } from '../../../../../../state';
import * as d3 from 'd3';
import _ from 'lodash';
import './index.scss';

import { CitationFlowType } from '../../../../../../types/data.global';

interface PredictionGlyphProps {
  id: number;
  grantGroupName: string;
  glyphDataHistorical: any;
  glyphDataPredicted: any;
  glyphStyle: any;
  centerGrantNode_MaxMin: number[];
}

const PredictionGlyph: FC<PredictionGlyphProps> = (props) => {

  const { id, grantGroupName, glyphDataHistorical, glyphDataPredicted, glyphStyle, centerGrantNode_MaxMin } = props;

  // UI reducer
  const citationFlowType: string = useSelector((state: State) => state.uiReducer?.citationFlowType) as string;

  // Draw glyph
  const numGrantGlyphR: number = glyphStyle.glyphMaxR * glyphStyle.minR_Ratio.directImpact * 0.7;
  const numGrantHistorical: number = glyphDataHistorical.num_grant;
  let numGrantPredicted: number = 0;
  if (!_.isEmpty(glyphDataPredicted)) {
    numGrantPredicted = glyphDataPredicted.num_grant;
  }
  const numGrantSum = numGrantHistorical + numGrantPredicted;

  const glyphRScale = d3.scalePow() // scaleLinear, scaleSymlog
    .domain([0, numGrantSum])
    .range([0, numGrantGlyphR])
    .exponent(5); // > 1: makes large numbers larger and small numbers smaller

  // Log scale
  const nodeScaleLog = d3.scaleLog()
    .domain([centerGrantNode_MaxMin[0], centerGrantNode_MaxMin[1]]) // Domain should start from a positive number, not zero
    .range([0.2, 1]);
  const nodeScale = nodeScaleLog(numGrantHistorical);

  // Draw the historical circle
  const historicalCircle = <circle cx={0} cy={0} r={glyphRScale(numGrantHistorical)}
    id={`prediction-glyph--numGrantHistorical-${numGrantHistorical}`}
    fill={'url(#grant-glyph-prediction)'}
    strokeOpacity={1}/>;

  // Draw the predicted circle
  const predictedCircle = <circle
    cx={0} cy={0}
    r={glyphRScale(numGrantSum)}
    id={`prediction-glyph--numGrantSum-${numGrantSum}`}
    fill="#AE7BAC"
    stroke="none"
  />;

  let scale = 1;
  if (citationFlowType === CitationFlowType.PREDICTION) {
    scale = 3; // Fixed scale in prediction mode
  }
  const glyphGroup: JSX.Element = <g id={`prediction-g-${grantGroupName}`} transform={`scale(${scale * nodeScale})`}>
    { (citationFlowType === CitationFlowType.PREDICTION) ? predictedCircle : <></>}
    {historicalCircle}
  </g>;

  return (
    <g key={`prediction-g-${id}-${grantGroupName}`}>
      {glyphGroup}
      <text x={0} y={0} dx={+0} dy={+42} textAnchor="middle" style={{ fontSize: 'var(--t-svg-glyph-label-size)' }} fill="#404040" transform="rotate(0)">{grantGroupName}</text>
    </g>
  );
};

export default PredictionGlyph;
