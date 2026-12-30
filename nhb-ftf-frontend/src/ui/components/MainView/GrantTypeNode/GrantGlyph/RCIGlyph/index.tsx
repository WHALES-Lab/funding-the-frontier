import { FunctionComponent as FC, useState } from 'react';
import * as d3 from 'd3';
import _ from 'lodash';
import './index.scss';

import { MainViewTypes } from '../../../../../../types/data';
import { State } from '../../../../../../state';
import { useSelector } from 'react-redux';

import PredictionGlyph from '../PredictionGlyph';

interface RCIGlyphProps {
  id: number;
  grantGroupName: string;
  glyphDataHistorical: any;
  glyphDataPredicted: any;
  attributeScale: any;
  attributeNameDict: any;
  glyphParameterDict: any;
  glyphStyle: any;
  centerGrantNode_MaxMin: number[];
}

const RCIGlyph: FC<RCIGlyphProps> = (props) => {

  // Reference: radar chart (use lineRadial)
  // https://gist.github.com/nbremer/21746a9668ffdf6d8242

  const { id, grantGroupName,
          glyphDataHistorical, glyphDataPredicted,
          attributeScale, attributeNameDict, glyphStyle, centerGrantNode_MaxMin } = props;

  // UI reducer
  const highlightedImpactFieldNode: MainViewTypes.HighlightedImpactFieldNode = useSelector((state: State) => state.dataReducer?.highlightedImpactFieldNode) as MainViewTypes.HighlightedImpactFieldNode;

  const [isVisibleDirectImpactAxis, setIsVisibleDirectImpactAxis] = useState(false);
  const [isVisibleIndirectImpactAxis, setIsVisibleIndirectImpactAxis] = useState(false);
  const [, setTextLabelVisibility] = useState('hidden');

  // Draw glyph
  const drawImpactDotCurve = (attrNameList: any, scale: any, glyphData: any, impactType: string) => {
    // Set up the line generator and angle step
    let angleStep = 2 * Math.PI / attrNameList.length; // Calculate the angle for each attribute

    // Draw axis
    const axisElementList: JSX.Element[] = attrNameList.map((attr: any, i: number) => {
      let parts = attr.split('_');

      let entity = parts[parts.length - 1];
      if (parts[2] !== 'citing') {
        entity = parts.slice(2).join('_');
      }

      const displayAttrName = impactType === 'directImpact' ? isVisibleDirectImpactAxis : isVisibleIndirectImpactAxis;
      return (
        <g key={`RCI-glyph-axis-g-${i}-${impactType}`} id={`RCI-glyph-axis-g-${i}-${impactType}`} style={{ display: displayAttrName ? 'block' : 'none' }}
        >
          <text
            x={scale(1) * Math.cos(i * angleStep - Math.PI/2)}
            y={scale(1) * Math.sin(i * angleStep - Math.PI/2)}
            style={{ fontSize: 'var(--t-svg-glyph-axis-label-size)' }}
            fill="#747474"
            transform={ (parts[2] !== 'citing') ? 'translate(-4, 0)' : 'translate(-12, 0)'}
          >
            {entity}
          </text>
          <line id="RCI-glyph-axis"
            x1={0} y1={0}
            x2={scale(1) * Math.cos(i * angleStep - Math.PI/2)}
            y2={scale(1) * Math.sin(i * angleStep - Math.PI/2)}
            stroke="#CDCDCD" strokeDasharray={'3 4'} strokeWidth={1}
          />
        </g>
      );
    });

    // Draw dot
    // Calculate the position for each dot
    let dots: { x: number; y: number, attrName: string, value: number, diff_value_to_baseline: number, angle: number }[] = [];
    attrNameList.forEach((attr: any, i: number) => {
      let angle = i * angleStep;
      let value = glyphData[attr];
      dots.push({
          x: scale(value) * Math.cos(angle - Math.PI/2),
          y: scale(value) * Math.sin(angle - Math.PI/2),
          attrName: attr,
          value: value,
          diff_value_to_baseline: value - 1,
          angle: angle,
      });
    });

    // Ripple with varying widths, double encoding with position: value - baseline (1)
    const rippleWidthRange = {
      min: 1,
      max: 8, // 6 pixels
    };
    // Calc max, min of diff_value to baseline
    const diffValueToBaselineList = dots.map(d => Math.abs(d.diff_value_to_baseline));
    const diffValueRange = d3.extent(diffValueToBaselineList) as [number, number];
    const rippleWidthScale = d3.scaleLinear()
      .domain(diffValueRange)
      .range([rippleWidthRange.min, rippleWidthRange.max]);
    const dotElementList_ForVariedWidth: JSX.Element[] = [];

    const dotList_OuterRing: any[] = [];
    const dotList_InnerRing: any[] = [];
    const dotList_ForRipple: any[] = [];
    dots.forEach((dot, i: number) => {
      const angle = dot.angle;
      const value = dot.value;
      const diffValue = Math.abs(dot.diff_value_to_baseline);
      const dotWidth = rippleWidthScale(diffValue);
      const halfWidth = dotWidth / 2;
      const cx = dot.x + halfWidth * Math.cos(angle - Math.PI/2);
      const cy = dot.y + halfWidth * Math.sin(angle - Math.PI/2);
      const r = Math.sqrt(Math.pow(cx, 2) + Math.pow(cy, 2));

      dotList_OuterRing.push({
        r: r,
        value: value + diffValue / 2,
        angle: angle,
        x: cx,
        y: cy
      });
      dotList_ForRipple.push({
        r: r,
        value: value + diffValue / 2,
        angle: angle,
        x: cx,
        y: cy
      });
      dotElementList_ForVariedWidth.push(
        <circle key={i} id={`RCI-ripple-dot-${dot.attrName}-${dot.value}-${i}`}
          cx={cx} cy={cy}
          r={2} fill="none"
          fillOpacity={0.9}
          onMouseEnter={(e) => {
            setTextLabelVisibility('visible');
          }}
          onMouseLeave={(e) => {
            setTextLabelVisibility('hidden');
          }}
        />
      );
    });
    _.forEachRight(dots, (dot, i: number) => {
      const value = dot.value;
      const angle = dot.angle;
      const diffValue = Math.abs(dot.diff_value_to_baseline);
      const dotWidth = rippleWidthScale(diffValue);
      const halfWidth = dotWidth / 2;
      const cx = dot.x - halfWidth * Math.cos(angle - Math.PI/2);
      const cy = dot.y - halfWidth * Math.sin(angle - Math.PI/2);
      const r = Math.sqrt(Math.pow(cx, 2) + Math.pow(cy, 2));

      dotList_InnerRing.push({
        r: r,
        value: value + diffValue / 2,
        angle: angle,
        x: cx,
        y: cy
      });
      dotList_ForRipple.push({
        r: r,
        value: value + diffValue / 2,
        angle: angle,
        x: cx,
        y: cy
      });
      dotElementList_ForVariedWidth.push(
        <circle key={`RCI-ripple-dot-${dot.attrName}-${dot.value}-${i}`} id={`RCI-ripple-dot-${dot.attrName}-${dot.value}-${i}`}
          cx={cx} cy={cy}
          r={2} fill="none"
          fillOpacity={0.9}
          onMouseEnter={(e) => {
            setTextLabelVisibility('visible');
          }}
          onMouseLeave={(e) => {
            setTextLabelVisibility('hidden');
          }}
        />
      );
    });

    // Draw line
    const lineGenerator2 = d3.lineRadial()
      .angle((d: any) => d.angle)
      .radius((d: any) => d.r)
      .curve(d3.curveCardinalClosed.tension(-0.2));
    // Ring: drawn with a mask and two paths
    // Input
    const lineCurvePath_OuterRing = lineGenerator2(dotList_OuterRing) as string;
    const lineCurvePath_InnerRing = lineGenerator2(dotList_InnerRing) as string;

    const maskID = grantGroupName.replace(/\s/g, '_');
    const lineRippleElement = <g id={`lineRipple-${impactType}-${grantGroupName}`} key={`lineRipple-${impactType}-${grantGroupName}`}
      onMouseEnter={(e) => {
                                  if (impactType === 'directImpact') {
                                    setIsVisibleDirectImpactAxis(true);
                                  } else if (impactType === 'indirectImpact') {
                                    setIsVisibleIndirectImpactAxis(true);
                                  }
                                }}
      onMouseLeave={(e) => {
                                  setIsVisibleDirectImpactAxis(false);
                                  setIsVisibleIndirectImpactAxis(false);
                                }}
                              >
      <defs>
        <mask id={`${impactType}-${maskID}`}>
          <path
            d={lineCurvePath_OuterRing}
            fill={'white'}
                                    />
          <path
            d={lineCurvePath_InnerRing}
            fill={'black'}
                                    />
        </mask>
      </defs>
      <path
        mask={`url(#${impactType}-${maskID})`}
        d={lineCurvePath_OuterRing}
        fill={`url(#RCI-glyph-${impactType})`}
                                />
      <path
        d={lineCurvePath_InnerRing}
        fill={`url(#RCI-glyph-${impactType}-innerCircle`} // RCI-glyph-indirectImpact-innerCircle
                                />
    </g>;

    return [
      dotElementList_ForVariedWidth,
      lineRippleElement,
      axisElementList,
    ];
  };

  // Direct impact
  const attrNameList_directImpact = attributeNameDict.directImpact;
  const scaleDict_directImpact = attributeScale.directImpact;
  const [
    dotElementList_ForVariedWidth_directImpact, lineRipple_directImpact, axisElementList_directImpact
  ] = drawImpactDotCurve(attrNameList_directImpact, scaleDict_directImpact, glyphDataHistorical, 'directImpact');
  // Baseline circles
  const baselineCircle_directImpact = <circle cx={0} cy={0} r={scaleDict_directImpact(1)} fill="none" stroke="#CDCDCD" strokeDasharray={5} />;

  // Indirect impact
  const attrNameList_indirectImpact = attributeNameDict.indirectImpact;
  const scaleDict_indirectImpact = attributeScale.indirectImpact;
  const [
    dotElementList_ForVariedWidth_indirectImpact, lineRipple_indirectImpact, axisElementList_indirectImpact
  ] = drawImpactDotCurve(attrNameList_indirectImpact, scaleDict_indirectImpact, glyphDataHistorical, 'indirectImpact');
  const baselineCircle_indirectImpact = <circle cx={0} cy={0} r={scaleDict_indirectImpact(1)} fill="none" stroke="#CDCDCD" strokeDasharray={5} />;

  // Inner circle: num_grant: historical + predicted
  const predictionGlyph: JSX.Element = <PredictionGlyph
    key={`prediction-g-${id}-${grantGroupName}-${glyphDataHistorical.num_grant}`}
    id={id}
    grantGroupName={grantGroupName}
    glyphDataHistorical={glyphDataHistorical}
    glyphDataPredicted={glyphDataPredicted}
    glyphStyle = {glyphStyle}
    centerGrantNode_MaxMin = {centerGrantNode_MaxMin}
                                      />;

  if (highlightedImpactFieldNode.impactFieldID === '') {
    return (
      <g key={`RCI-glyph-g-${id}-${grantGroupName}`}>
        {dotElementList_ForVariedWidth_indirectImpact}
        {lineRipple_indirectImpact}
        {axisElementList_indirectImpact}

        {dotElementList_ForVariedWidth_directImpact}
        {lineRipple_directImpact}
        {axisElementList_directImpact}

        {baselineCircle_directImpact}
        {baselineCircle_indirectImpact}

        {predictionGlyph}
      </g>
    );
  } else {
    return (
      <g key={`RCI-glyph-g-${id}-${grantGroupName}`}>
        {predictionGlyph}
      </g>
    );
  }

};

export default RCIGlyph;
