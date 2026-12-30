import { FunctionComponent as FC, useRef, useEffect } from 'react';
import { ImpactViewTypes } from '../../../../../types/data';
import * as d3 from 'd3';
import NoData from '../NoData';
import './index.scss';

interface MeanBarChartProps {
  data: ImpactViewTypes.MeanBarChartDataUnit | null;
  width: number;
  height: number;
  color: string[];
  drawLabel: boolean;
}

interface MeanDataUnit {
    attributeName: string;
    mean: number;
}

const MeanBarChart: FC<MeanBarChartProps> = (props) => {
    const { data, width, height, color, drawLabel } = props;

    const svgRef = useRef<SVGSVGElement>(null);

    useEffect(() => {
        if (!data) return;

        const margin = { top: 5, right: 70, bottom: 10, left: 10 };
        // Hover axis labels are drawn inside the chart (overlaying the bars),
        // with their baseline this far above the bottom edge of the background
        const TICK_LABEL_BOTTOM_GAP = 6;
        const chartWidth  = Math.max(0, width - margin.left - margin.right);
        const chartHeight = Math.max(0, height - margin.top - margin.bottom);

        const svg = d3.select(svgRef.current)
        .attr('width', width)
        .attr('height', height);

        svg.selectAll('*').remove();

        // The backend sends the means; a missing mean is drawn as 0
        const meanData: MeanDataUnit[] = [
            { attributeName: 'global', mean: data.global || 0 },
            { attributeName: 'selected', mean: data.selected || 0 },
        ];

        const yScale = d3.scaleBand()
        .range([0, chartHeight])
        .domain(meanData.map(d => d.attributeName))
        .padding(0.2);

        const xMaxValue = d3.max(meanData, d => d.mean) || 0;
        const xMInValue = d3.min(meanData, d => d.mean) || 0;
        const xDiffValue = xMaxValue - xMInValue;

        const hardCodeXMaxValue = Math.ceil(xMaxValue + 1.5 * xDiffValue);

        const xScale = d3.scaleLinear()
        .domain([0, hardCodeXMaxValue])
        .range([0, chartWidth]);

        const g = svg.append('g')
        .attr('transform', `translate(${margin.left},${margin.top})`);

        // Add a gray background
        g.append('rect')
            .attr('width', width)
            .attr('height', height)
            .attr('fill', '#F5F5F5')
            .attr('rx', 5) // Set the corner radius
            .attr('ry', 5) // Set the corner radius
            .attr('transform', `translate(${-margin.left}, ${-margin.top})`)
            .style('z-index', 0);

        g.append('g')
            .attr('class', 'axis-hidden') // Add the hidden class
            .attr('transform', `translate(0, ${chartHeight})`)
            .call(
                d3.axisBottom(xScale)
                .ticks(5)
                .tickSize(-(height-margin.top-margin.bottom))
                .tickFormat(d3.format('0.2f'))
            )
            .call(g => g.select('.domain')
                .remove())
            .call(g => g.selectAll('.tick line')
                .attr('stroke-opacity', 0.5)
                .attr('stroke-dasharray', '2,2'))
            .selectAll('text') // Select all tick text
            .style('font-size', 'var(--fs-2xs)') // Set the font size
            .style('color', 'gray') // Set the font color
            // Place labels just above the bottom edge (baseline-aligned) so they
            // stay fully visible; a light halo keeps them readable over bars
            .attr('y', margin.bottom - TICK_LABEL_BOTTOM_GAP)
            .attr('dy', 0)
            .style('paint-order', 'stroke')
            .style('stroke', '#F5F5F5')
            .style('stroke-width', '3px')
            .style('stroke-linejoin', 'round');

        g.selectAll('.domain, .tick line') // Select the axis lines and tick lines
            .attr('stroke', 'gray'); // Set the color

            svg.on('mouseenter', function() {
                svg.selectAll('.axis-hidden').style('opacity', 1); // Show the axis
            })
            .on('mouseleave', function() {
                svg.selectAll('.axis-hidden').style('opacity', 0); // Hide the axis
            });

        meanData.forEach((unit, index) => {
            const unitName = unit.attributeName;
            const meanValue = unit.mean;

            // Draw the boxes
            g.append('rect')
                .attr('x', xScale(0))
                .attr('y', yScale(unitName)!)
                .attr('width', xScale(meanValue))
                .attr('height', yScale.bandwidth())
                .attr('fill', color[index % color.length])
                .attr('fill-opacity', 0.8);
        });

        // Draw the legend — anchored to the top-right corner with an inner
        // padding, sized from the rendered text so it never gets clipped.
        if (drawLabel) {
            const LEGEND_PAD_X = 10;   // Distance from the right edge
            const LEGEND_PAD_Y = 8;    // Distance from the top edge
            const SWATCH = 10;
            const legend = g.append('g');

            // Measure a text node. getBBox() returns 0 (Chrome) or throws
            // (Firefox) while the chart is inside a hidden (display:none)
            // subview, so fall back to an estimate from the computed font size.
            const measureText = (node: SVGTextElement | null): { width: number, height: number } => {
                if (!node) return { width: 0, height: 12 };
                try {
                    const box = node.getBBox();
                    if (box.width > 0 && box.height > 0) return { width: box.width, height: box.height };
                } catch (e) {
                    // Fall through to the estimate
                }
                const fontPx = parseFloat(window.getComputedStyle(node).fontSize) || 11;
                return { width: (node.textContent ?? '').length * fontPx * 0.6, height: fontPx * 1.2 };
            };
            let legendTextWidth = 0;

            let rowY = 0;
            meanData.forEach((unit, index) => {
                const legendRow = legend.append('g')
                    .attr('transform', `translate(0, ${rowY})`);

                legendRow.append('rect')
                    .attr('width', SWATCH)
                    .attr('height', SWATCH)
                    .attr('fill', color[index] || 'black');

                const text = legendRow.append('text')
                    .attr('x', SWATCH + 5)
                    .attr('y', SWATCH / 2)
                    .attr('dominant-baseline', 'central')
                    .style('font-size', 'var(--fs-xs)')
                    .text(unit.attributeName); // Assume the legend text is the key of unit

                const textSize = measureText(text.node() as SVGTextElement | null);
                legendTextWidth = Math.max(legendTextWidth, textSize.width);
                rowY += Math.max(SWATCH, textSize.height) + 4;
            });

            // Right-align the whole legend inside the gray background
            const legendWidth = SWATCH + 5 + legendTextWidth;
            const legendX = width - margin.left - LEGEND_PAD_X - legendWidth;
            const legendY = LEGEND_PAD_Y - margin.top;
            legend.attr('transform', `translate(${legendX}, ${legendY})`);
        }

    }, [data, width, height]); // Redraw when the container is resized, not only on new data

    return (
      <div className="mean-barchart-chart-component">
        {data ? <svg ref={svgRef}></svg> : <NoData width={width} height={height} />}
      </div>
    );
};

export default MeanBarChart;
