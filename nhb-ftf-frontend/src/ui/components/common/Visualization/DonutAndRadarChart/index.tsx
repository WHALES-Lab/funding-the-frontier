import React, { FunctionComponent as FC, useState, useRef, useEffect } from 'react';
import './index.scss';

import SideViewTooltipComponent from '../../SideViewTooltipComponent';
import { TooltipTypes, PIViewTypes } from '../../../../../types/data';

import { schemeCategory10 } from 'd3-scale-chromatic';
import { scaleOrdinal } from 'd3-scale';
import { prepareData } from '../RadarChart/prepareData';
import { createRadarChart } from '../RadarChart/createRadarChart';

interface DonutAndRadarChartProps {
  // DonutChart
  donutChartDataOuter: PIViewTypes.DonutChartDataUnit[];
  donutChartDataInner: PIViewTypes.DonutChartDataUnit[];
  donutChartDiameter: number;
  donutChartColorMap: Record<string, string>;

  // RadarChart
  radarChartTitle: string;
  radarChartData: PIViewTypes.RadarChartEntity[];
  radarChartDiameter: number;
  radarChartColorMap: Record<string, string>;
}

const DonutAndRadarChart: FC<DonutAndRadarChartProps> = (props) => {

  const { donutChartDataOuter, donutChartDataInner, donutChartDiameter, donutChartColorMap, radarChartTitle, radarChartData, radarChartDiameter, radarChartColorMap } = props;

  // Define the tooltip state
  const [tooltipOpacity, setTooltipOpacity] = useState(0);
  const [tooltipPosition, setTooltipPosition] = useState({ left: 0, top: 0 });
  const [tooltipData, setTooltipData] = useState<TooltipTypes.TooltipDataUnit[]>([{ ' ': 0 }]);

  // Handle the mouse enter event
  const handleMouseEnter = (event: React.MouseEvent<SVGPathElement>, data: PIViewTypes.DonutChartDataUnit) => {
    const attributeName = Object.keys(data)[0];
    const value = data[attributeName];
    setTooltipData([{ [attributeName]: value }]);
    setTooltipPosition({
      left: event.clientX + 24,
      top: event.clientY + 24,
    });
    setTooltipOpacity(1);
  };

  // Handle the mouse leave event
  const handleMouseLeave = () => {
    setTooltipOpacity(0);
  };

  // Helper function that describes the SVG path of a donut chart segment
  const describeArc = (
    x: number, // x coordinate of the center
    y: number, // y coordinate of the center
    radius: number, // Outer radius
    startAngle: number, // Start angle
    endAngle: number, // End angle
    innerRadius: number = 0 // Inner radius, defaults to 0
  ) => {
    const start = polarToCartesian(x, y, radius, endAngle); // Start point of the outer arc
    const end = polarToCartesian(x, y, radius, startAngle); // End point of the outer arc
    const innerStart = polarToCartesian(x, y, innerRadius, endAngle); // Start point of the inner arc
    const innerEnd = polarToCartesian(x, y, innerRadius, startAngle); // End point of the inner arc
    const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1'; // Large arc flag
    // Combine into a complete SVG path string
    const d = [
      'M', start.x, start.y, // Move to the start point of the outer arc
      'A', radius, radius, 0, largeArcFlag, 0, end.x, end.y, // Draw the outer arc
      'L', innerEnd.x, innerEnd.y, // Draw a line from the end of the outer arc to the end of the inner arc
      'A', innerRadius, innerRadius, 0, largeArcFlag, 1, innerStart.x, innerStart.y, // Draw the inner arc in the opposite direction
      'Z' // Close the path
    ].join(' ');
    return d;
  };

  // Helper function that converts polar coordinates to Cartesian coordinates
  const polarToCartesian = (centerX: number, centerY: number, radius: number, angleInDegrees: number) => {
    const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180.0; // Convert degrees to radians, and shift the start point to the top
    return {
      x: centerX + radius * Math.cos(angleInRadians), // Compute the x coordinate
      y: centerY + radius * Math.sin(angleInRadians) // Compute the y coordinate
    };
  };

  // Helper function that sums the values in the data array
  const sumValues = (data: PIViewTypes.DonutChartDataUnit[]) => data.reduce((sum, item) => sum + Object.values(item)[0], 0);
  const totalOuter = sumValues(donutChartDataOuter); // Sum of the outer data
  const totalInner = sumValues(donutChartDataInner); // Sum of the inner data

  // Helper function that computes the start and end angles of each segment
  const calculateAngles = (data: PIViewTypes.DonutChartDataUnit[], total: number) => {
    let startAngle = 0;
    return data.map((item) => {
      const value = Object.values(item)[0];
      // With no data (total 0) every segment is empty, instead of a NaN angle from 0 / 0
      const endAngle = total > 0 ? startAngle + (value / total) * 360 : startAngle;
      const angles = { startAngle, endAngle };
      startAngle = endAngle; // The next segment's start angle is the current end angle
      return angles;
    });
  };

  const outerAngles = calculateAngles(donutChartDataOuter, totalOuter); // Compute the angles of the outer data
  const innerAngles = calculateAngles(donutChartDataInner, totalInner); // Compute the angles of the inner data

  // Compute the radii of the outer and inner donuts
  const outerRadiusOuterDonut = donutChartDiameter / 2; // Outer radius of the outer donut
  const outerRadiusInnerDonut = outerRadiusOuterDonut * 0.94; // Inner radius of the outer donut
  const innerRadiusOuterDonut = outerRadiusOuterDonut * 0.92; // Inner radius of the outer donut
  const innerRadiusInnerDonut = outerRadiusOuterDonut * 0.82; // Inner radius of the inner donut

  // RadarChart
  const radarChartRef = useRef(null);
  const donutChartRef = useRef(null);
  const radarChartIdString = `${radarChartTitle}-component`;

  useEffect(() => {
    // Prepare the config options
    const cfg = {
        w: radarChartDiameter, // Use the passed-in diameter
        h: radarChartDiameter,
        margin: { top: 0, right: 0, bottom: 0, left: 0 }, // Set to 0 to make sure it aligns with the donut chart center
        color: radarChartColorMap || scaleOrdinal(schemeCategory10)

    };
    // Prepare the data format
    const formattedData = prepareData(radarChartData);
    // Call the RadarChart function to create the chart
    createRadarChart(`.${radarChartIdString}`, formattedData, cfg);
  }, [radarChartData, radarChartDiameter, radarChartColorMap]);

  return (
    <>
      <div className="donut-and-radar-chart-component">
        {/* Render the tooltip */}
        <SideViewTooltipComponent
          tooltipPosition={tooltipPosition}
          tooltipOpacity={tooltipOpacity}
          tooltipData={tooltipData}
          />

        {/* RadarChart */}
        <div className={`radar-chart-component ${radarChartIdString}`}
          style={{ width: donutChartDiameter, height: donutChartDiameter }}>
          <svg ref={radarChartRef}></svg>
        </div>

        {/* Donut chart */}
        <div className="donut-chart-component"
          style={{ width: donutChartDiameter, height: donutChartDiameter }}>
          <svg
            width={donutChartDiameter}
            height={donutChartDiameter}
            viewBox={`0 0 ${donutChartDiameter} ${donutChartDiameter}`}
            ref={donutChartRef}
          >
            <g>
              {outerAngles.map((angles, index) => {
                const key = Object.keys(donutChartDataOuter[index])[0];
                return (
                  <path
                    key={key}
                    d={describeArc(
                      donutChartDiameter / 2,
                      donutChartDiameter / 2,
                      outerRadiusOuterDonut,
                      angles.startAngle,
                      angles.endAngle,
                      outerRadiusInnerDonut
                    )}
                    fill={donutChartColorMap[key]|| 'black'} // Set the segment color
                    fillOpacity={0.3}
                    onMouseEnter={(e) => handleMouseEnter(e, donutChartDataOuter[index])}
                    onMouseLeave={handleMouseLeave}
                  />
                );
              })}
              {innerAngles.map((angles, index) => {
                const key = Object.keys(donutChartDataInner[index])[0];
                return (
                  <path
                    key={key}
                    d={describeArc(
                      donutChartDiameter / 2,
                      donutChartDiameter / 2,
                      innerRadiusOuterDonut,
                      angles.startAngle,
                      angles.endAngle,
                      innerRadiusInnerDonut
                    )}
                    fill={donutChartColorMap[key] || 'black'} // Set the segment color
                    fillOpacity={0.6}
                    onMouseEnter={(e) => handleMouseEnter(e, donutChartDataInner[index])}
                    onMouseLeave={handleMouseLeave}
                  />
                );
              })}
            </g>
          </svg>
        </div>
      </div>
    </>
  );
};

export default DonutAndRadarChart;
