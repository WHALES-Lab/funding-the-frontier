import { FunctionComponent as FC, useState, useRef, useEffect } from 'react';
import { ImpactViewTypes } from '../../../../../types/data';
import * as d3 from 'd3';
import NoData from '../NoData';
import './index.scss';

interface AreaChartProps {
  chartTitle: string;
  data: ImpactViewTypes.AreaChartDataUnit[];
  width: number;
  height: number;
  color: string[];
  drawLabel: boolean;
}

const AreaChart: FC<AreaChartProps> = (props) => {

    const { chartTitle, data, width, height, color, drawLabel } = props;

    const svgRef = useRef(null);
    const hasData = !!data?.[0] && !!Object.values(data[0])[0]?.length;

    // Whether to draw axes
    const drawAxis = true;

    // Set margins
    // With axes
    let margin = { top: 5, right: 50, bottom: 10, left: 15 };
    if (drawLabel===false) {
        margin = { top: 5, right: 5, bottom: 10, left: 15 };
    }

    // Create a state variable to store the median info of each unit
    const [mediansAndMeans, setMediansAndMeans] = useState<{ unitName: string; median: number; mean: number }[]>([]);

    useEffect(() => {
        // Ensure the data is valid
        if (!data || data.length === 0 || !data[0] || !Array.isArray(Object.values(data[0])[0])) return;

        const newMediansAndMeans = data.map(unit => {
            const values = Object.values(unit)[0].filter(v => v !== undefined) as number[];
            const sortedValues = [...values].sort((a, b) => a - b);
            const midIndex = Math.floor(sortedValues.length / 2);
            const median = sortedValues.length % 2 !== 0
                ? sortedValues[midIndex]
                : (sortedValues[midIndex - 1] + sortedValues[midIndex]) / 2;
            // Calculate the mean
            const sum = values.reduce((acc, val) => acc + val, 0);
            const mean = sum / values.length;

            return {
                unitName: Object.keys(unit)[0],
                median,
                mean // Add the mean to the returned object
            };
        });

        // Update the state variable
        setMediansAndMeans(newMediansAndMeans);

        // Get all property values of the first element of data (i.e. number[] arrays)
        const firstItemValues = Object.values(data[0]);

        // Check that the first element of data has properties and that the value of its first property (number[] array) is not empty
        if (!firstItemValues || !firstItemValues[0] || firstItemValues.length === 0 || firstItemValues[0].length === 0) return;

        const innerWidth  = Math.max(0, width - margin.left - margin.right);
        const innerHeight = Math.max(0, height - margin.top - margin.bottom);

        // Clear existing graphics
        d3.select(svgRef.current).selectAll('*').remove();

        // Create SVG container
        const svg = d3.select(svgRef.current)
            .attr('width', width)
            .attr('height', height)
            .append('g')
            .attr('transform', `translate(${margin.left}, ${margin.top})`);

        // Add gray background
        svg.append('rect')
        .attr('width', width)
        .attr('height', height)
        .attr('fill', '#F5F5F5')
        .attr('rx', 5) // Set corner radius
        .attr('ry', 5) // Set corner radius
        .attr('transform', `translate(${-margin.left}, ${-margin.top})`);

        // Compute the overall range of all data units
        const allValues = data.flatMap(d => Object.values(d)[0]).filter(v => v !== undefined) as number[];
        const maxValue = d3.max(allValues) || 0;
        const minValue = d3.min(allValues) || 0;
        const extendedMaxValueX = Math.ceil(maxValue * 1.1); // Assume 10% padding

        let thresholds;
        if (maxValue !== undefined && minValue !== undefined && (maxValue - minValue) < 50) {
            // When the difference between max and min is less than 50, generate a continuous threshold array
            thresholds = d3.range(0, extendedMaxValueX+1);
        } else {
            // Otherwise, use the default threshold settings or other logic
            thresholds = d3.range(0, extendedMaxValueX, extendedMaxValueX / 50);
        }
        const histogram = d3.histogram()
        .value(d => d)
        .domain([0, extendedMaxValueX])
        .thresholds(thresholds);
        // step: the step size in d3.range, here extendedMaxValueX / 30. The step determines the interval between elements in the generated thresholds array, which in turn determines the width of the bins
        // Dividing extendedMaxValueX by 30 means you want the whole data range split evenly into 20 segments, each representing a bin

        // Create x and y scales
        const xScale = d3.scaleLinear()
        .domain([0, extendedMaxValueX])
        .range([0, innerWidth]);

        // Find the size of the largest "bucket" in each histogram (i.e. how many data points are in that bucket)
        const yMaxValues = data.map(d => {
            const values = Object.values(d)[0].filter(v => v !== undefined) as number[];
            const bins = histogram(values);
            return d3.max(bins, bin => bin.length) || 0;
          });

        const yMax = d3.max(yMaxValues) || 0;
        const extendedMaxValueY = yMax * 1.1; // Assume 10% padding

        const yScale = d3.scaleLog()
        .domain([1, extendedMaxValueY])
        .range([innerHeight, 0]);

        if (drawAxis) {
            // Draw x axis
            svg.append('g')
            .attr('class', 'axis-hidden') // Add hidden class
            .attr('transform', `translate(0, ${innerHeight})`)
            .call(
                d3.axisBottom(xScale)
                .ticks((maxValue-minValue)<5?(maxValue-minValue+1):5)
                .tickSize(-(height-margin.top-margin.bottom))
                .tickFormat(d3.format('0.1f'))
            )
            .call(g => g.select('.domain')
                .remove())
            .call(g => g.selectAll('.tick line')
                .attr('stroke-opacity', 0.5)
                .attr('stroke-dasharray', '2,2'))
            .selectAll('text') // Select all tick text
            .style('font-size', 'var(--fs-2xs)') // Set font size
            .style('color', 'gray') // Set font color
            // Keep x labels inside the chart: baseline 4px above the bottom edge
            .attr('y', margin.bottom - 4)
            .attr('dy', 0)
            .style('paint-order', 'stroke')
            .style('stroke', '#F5F5F5')
            .style('stroke-width', '3px')
            .style('stroke-linejoin', 'round');

            // Draw y axis
            svg.append('g')
            .attr('class', 'axis-hidden') // Add hidden class
            .call(
                d3.axisLeft(yScale)
                .ticks(3)
                .tickSize(-(width-margin.left-margin.right))
                .tickFormat(d3.format('1d'))
            )
            .call(g => g.select('.domain')
                .remove())
            .call(g => g.selectAll('.tick:not(:first-of-type) line')
                .attr('stroke-opacity', 0.5)
                .attr('stroke-dasharray', '2,2'))
            .selectAll('text') // Select all tick text
            .style('font-size', 'var(--fs-2xs)') // Set font size
            .style('color', 'gray') // Set font color
            // Keep y labels inside the plot (right of the axis) instead of the
            // narrow left margin, so they are never clipped
            .attr('x', 3)
            .attr('dy', '-0.2em')
            .attr('text-anchor', 'start')
            .style('paint-order', 'stroke')
            .style('stroke', '#F5F5F5')
            .style('stroke-width', '3px')
            .style('stroke-linejoin', 'round');

            svg.selectAll('.domain, .tick line') // Select axis lines and tick lines
            .attr('stroke', 'gray'); // Set color

            svg.on('mouseenter', function() {
                svg.selectAll('.axis-hidden').style('opacity', 1); // Show axis
            })
            .on('mouseleave', function() {
                svg.selectAll('.axis-hidden').style('opacity', 0); // Hide axis
            });
        }

        // Define area generator
        const area = d3.area<d3.Bin<number, number>>()
        .x0(d => Math.max(xScale(d.x0 ?? 0)-xScale((d.x1 ?? 0) - (d.x0 ?? 0))/2, 0)) // Use the start point as the left boundary
        .x1(d => Math.min(xScale(d.x1 ?? 0)-xScale((d.x1 ?? 0) - (d.x0 ?? 0))/2, innerWidth)) // Use the end point as the right boundary
        .y0(innerHeight)
        .y1(d => yScale(d.length+1))
        .curve(d3.curveMonotoneX); // Generate a smooth curve while keeping it monotonic. This option suits cases where excessive fluctuation caused by local extrema should be avoided

        // Draw the area chart for each data unit
        data.forEach((unit, index) => {
            const bins = histogram(Object.values(unit)[0]);
            svg.append('path')
                .datum(bins)
                .attr('fill', color[index]||'black') // Cycle through the color array
                .attr('opacity', '0.9')
                .attr('d', area); // Generate the path string with the area generator function
        });

        // Draw legend
        if (drawLabel) {
            const legend = svg.append('g')
            .attr('transform', `translate(${innerWidth}, 0)`);

            data.forEach((unit, index) => {
            const legendRow = legend.append('g')
                .attr('transform', `translate(0, ${index * 15})`);

            legendRow.append('rect')
                .attr('width', 10)
                .attr('height', 10)
                .attr('fill', color[index] || 'black');

            legendRow.append('text')
                .attr('x', 15)
                .attr('y', 8)
                .style('font-size', 'var(--fs-xs)')
                .text(Object.keys(unit)[0]); // Assume the legend text is the key of unit
            });
        }

    }, [data, width, height, color]);

    return (
      <div className="area-chart-component">
        {hasData ? <svg ref={svgRef}></svg> : <NoData width={width} height={height} />}
        {/* Display the median of each unit here */}
        {chartTitle !== 'Productivity' &&  chartTitle !== 'H-index' ?
          <div>
            {mediansAndMeans.map(({ unitName, median, mean }, index) => (
              <div key={index}>
              </div>))}
            {mediansAndMeans.map(({ unitName, median, mean }, index) => (
              <div key={index}>
                <div>Mean of {unitName}: {mean.toFixed(3)}</div>
              </div>))}
          </div>
            : <div></div>}
      </div>
    );
};

export default AreaChart;
