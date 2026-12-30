import React, { FunctionComponent as FC, useState, useRef, useEffect, useLayoutEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux'; // To call action creators
import { bindActionCreators } from 'redux';
import { actionCreators, State } from '../../../../../state';
import { GrantViewTypes, TooltipTypes } from '../../../../../types/data';
import * as d3 from 'd3';
import { select, zoom } from 'd3';
import _ from 'lodash';
import { themeColor, visualizationStyle, grantViewStyle } from '../../../../../types/style.global';
import './index.scss';

import SideViewTooltipComponent from '../../SideViewTooltipComponent';

var numeral = require('numeral');

interface ScatterplotProps {
  chartTitle: string;
  data: GrantViewTypes.ScatterplotDataUnit[];
  width: number;
  height: number;
}

const Scatterplot: FC<ScatterplotProps> = (props) => {
    const { data, width, height } = props;

    const dispatch = useDispatch();
    const {
      setSelectedGrantTopicList,
    } = bindActionCreators(actionCreators, dispatch);

    // Kept by field code, not by position: the positions change with every query
    const selectedGrantTopicList = useSelector((state: State) => state.dataReducer?.selectedGrantTopicList) as GrantViewTypes.SelectedGrantTopicUnit[];
    const isSelected = (d: GrantViewTypes.ScatterplotDataUnit) => selectedGrantTopicList.some(topic => topic.grantFieldCode === d.grantFieldCode);
    const [, setShowTooltip] = useState<boolean>(false);
    const [tooltipOpacity, setTooltipOpacity] = useState<number>(0);
    const [tooltipPosition, setTooltipPosition] = useState<TooltipTypes.TooltipPosition>({
        left: 0,
        top: 0,
    });
    const [tooltipData, setTooltipData] = useState<TooltipTypes.TooltipDataUnit[]>([{ ' ': 0 }]);

    const handleScatterplotMouseEnter = (event: React.MouseEvent<SVGCircleElement>) => {
        const idString = event.currentTarget.id;
        const [grantField, fundingAmount] = idString.split('|');
        // The expression inside the square brackets is used as a computed property name
        setTooltipData([{ [grantField]: 'Funding Amount: $ ' + numeral(fundingAmount).format('0,0') }]);
        setTooltipPosition({
            left: event.clientX + 24,
            top: event.clientY + 24,
        });
        setShowTooltip(true);
        setTooltipOpacity(1);
      };
    const handleScatterplotMouseLeave = (event: React.MouseEvent<SVGCircleElement>) => {
        setShowTooltip(false);
        setTooltipOpacity(0);
      };

    // Click a point: add it to the selection, or remove it if it is already selected
    const handlePointClick = (d: GrantViewTypes.ScatterplotDataUnit) => {
        setSelectedGrantTopicList(isSelected(d)
            ? selectedGrantTopicList.filter(topic => topic.grantFieldCode !== d.grantFieldCode)
            : [...selectedGrantTopicList, { grantFieldName: d.grantField, grantFieldCode: d.grantFieldCode }]);
    };

    // Sort the data by fundingAmount in descending order
    const sortedData = [...data].sort((a, b) => b.fundingAmount - a.fundingAmount);

    // Compute the x- and y-axis scales
    const xExtent = d3.extent(data, d => d.xValue) as [number, number];
    const yExtent = d3.extent(data, d => d.yValue) as [number, number];

    // Compute the margins of the range
    const xMargin = (xExtent[1] - xExtent[0]) * 0.05; // X-axis margin is 5% of the range
    const yMargin = (yExtent[1] - yExtent[0]) * 0.05; // Y-axis margin is 5% of the range

    // Create the x- and y-axis scales
    const xScale = d3.scaleLinear()
        .domain([xExtent[0] - xMargin, xExtent[1] + xMargin])
        .range([0, width * 0.95]);

    const yScale = d3.scaleLinear()
        .domain([yExtent[0] - yMargin, yExtent[1] + yMargin])
        .range([height * 0.95, 0]);

    // Create the color scale
    const grantFieldColorMap: { [key: string]: string } = visualizationStyle.Scatterplot.grantFieldColorMap;

    // Create the point size scale
    const sizeScale = d3.scalePow()
        .domain(d3.extent(data, d => d.fundingAmount) as [number, number])
        .range([5, 50])
        .exponent(0.4); // Min and max radius

    const fontSizeScale = d3.scaleLog()
        .domain([5, 50])
        .range([2, 16]); // Min and max radius

    // Define the threshold
    const sizeThresholdOfLable = 20;

    // Make the SVG element zoomable and draggable
    const scatterplotSVGRef = useRef(null as SVGSVGElement| null);
    const scatterplotGroupRef = useRef<SVGGElement>(null);
    useEffect(() => {
        if (scatterplotSVGRef.current && scatterplotGroupRef.current) {
            const svg = select(scatterplotSVGRef.current);
            const group = select(scatterplotGroupRef.current);

            // @ts-ignore
            svg.call(zoom()
                .scaleExtent([0.5, 2]) // Set the zoom range
                .on('zoom', (event) => {
                    group.transition()
                        .duration(80) // Set the zoom speed
                        .attr('transform', event.transform);
                })
            );
        }
    }, []);

    // Center the drawing in the SVG on both axes. The points only span the top-left part of
    // the default viewBox (scales end at 95% of a 110% box), and big circles and their labels
    // stick out unevenly, so measure what was actually drawn and center the viewBox on it.
    // The viewBox keeps its default size (grows only if the drawing is larger), so the
    // on-screen scale of points and labels does not change.
    const defaultViewBoxW = width * 1.1;
    const defaultViewBoxH = height * 1.1;
    const [viewBox, setViewBox] = useState(`0 0 ${defaultViewBoxW} ${defaultViewBoxH}`);
    useLayoutEffect(() => {
        const group = scatterplotGroupRef.current;
        if (!group || !width || width <= 0) return;
        // getBBox ignores the group's own (zoom) transform: it measures the drawing itself
        const bbox = group.getBBox();
        if (!bbox.width || !bbox.height) {
            setViewBox(`0 0 ${defaultViewBoxW} ${defaultViewBoxH}`);
            return;
        }
        const viewBoxW = Math.max(defaultViewBoxW, bbox.width);
        const viewBoxH = Math.max(defaultViewBoxH, bbox.height);
        const centerX = bbox.x + bbox.width / 2;
        const centerY = bbox.y + bbox.height / 2;
        setViewBox(`${centerX - viewBoxW / 2} ${centerY - viewBoxH / 2} ${viewBoxW} ${viewBoxH}`);
    }, [data, width, height, defaultViewBoxW, defaultViewBoxH]);

    if (!width || width <= 0) return null;
    const boxHeight = height > 0 ? height : width;

    return (
      // Fill the visible area of the view (its width AND height), not a width x width square:
      // the view is shorter than it is wide, so a square ran past the bottom edge and the
      // drawing, centered in the square, sat low in what is actually visible
      <div className="scatterplot-chart" style={{ width, height: boxHeight }}>
        <svg
          width={Math.max(0, width - 2*grantViewStyle.scatterplot.margin)}
          height={Math.max(0, boxHeight - 2*grantViewStyle.scatterplot.margin)}
          viewBox={viewBox}
          ref={scatterplotSVGRef}
            >
          <g ref={scatterplotGroupRef}>
            {sortedData.map((d, i) => {
                    const radius = sizeScale(d.fundingAmount);
                    let fillColor = d3.color(grantFieldColorMap[d.grantField]); // Get the D3 color object
                    let strokeColor = _.cloneDeep(fillColor);
                    if (fillColor && strokeColor) { // Check that fillColor is not null
                        fillColor.opacity = 0.3;
                        strokeColor.opacity = 0.55;
                      }

                    return (
                      <g key={i} onClick={() => handlePointClick(d)}>
                        <circle
                          key={i}
                          className="scatterplot-point"
                          id={d.grantField + '|' + d.fundingAmount}
                          cx={xScale(d.xValue)}
                          cy={yScale(d.yValue)}
                          r={radius}
                          fill={fillColor ? fillColor.toString() : themeColor.defaultMode.baseColor}
                          opacity={0.95}
                          onMouseEnter={(e) => handleScatterplotMouseEnter(e)}
                          onMouseLeave={(e) => handleScatterplotMouseLeave(e)}
                          stroke={isSelected(d) ? (strokeColor ? strokeColor.toString() : themeColor.defaultMode.baseColor) : 'none'} // Stroke color of selected points
                          strokeWidth={isSelected(d) ? 2.5 : 0} // Stroke width of selected points
                          strokeOpacity={1} // Keep the stroke opacity at 1
                        />
                        {radius > sizeThresholdOfLable && (
                          <text
                            x={xScale(d.xValue)}
                            y={yScale(d.yValue)} // The text sits above the circle
                            textAnchor="middle"
                            fontSize={fontSizeScale(radius)}
                            fill={grantFieldColorMap[d.grantField]}
                            opacity={1}
                            >
                            {d.grantField}
                          </text>
                        )}
                      </g>
                    );
                })}
          </g>
        </svg>
        <SideViewTooltipComponent
          tooltipPosition={tooltipPosition}
          tooltipOpacity={tooltipOpacity}
          tooltipData={tooltipData}
            />
      </div>
    );
};

export default Scatterplot;
