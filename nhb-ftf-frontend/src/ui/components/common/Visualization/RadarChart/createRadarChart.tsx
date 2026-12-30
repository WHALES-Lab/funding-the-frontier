// RadarChart function implementation

import * as d3 from 'd3';
import { scaleOrdinal, scaleLinear } from 'd3-scale';
import { schemeCategory10 } from 'd3-scale-chromatic';
import { VisualizationTypes } from '../../../../../types/data';

interface RadarChartConfig {
    w: number;
    h: number;
    margin: { top: number; right: number; bottom: number; left: number };
    levels: number;
    maxValue: number;
    labelFactor: number;
    wrapWidth: number;
    opacityArea: number;
    dotRadius: number;
    opacityCircles: number;
    strokeWidth: number;
    roundStrokes: boolean;
    showLabel: boolean;
    color: Record<string, string> | d3.ScaleOrdinal<string, string, never>;
    // Index signature
    [key: string]: any;
}

// Radar tooltip is rendered on <body> (position: fixed) so no svg viewport or overflow:hidden ancestor clips it.
const RADAR_TOOLTIP_ID = 'radar-chart-tooltip';

const getRadarTooltip = (): HTMLDivElement => {
    let el = document.getElementById(RADAR_TOOLTIP_ID) as HTMLDivElement | null;
    if (!el) {
        el = document.createElement('div');
        el.id = RADAR_TOOLTIP_ID;
        el.setAttribute('role', 'tooltip');
        Object.assign(el.style, {
            position: 'fixed',
            left: '0px',
            top: '0px',
            zIndex: '2000',
            pointerEvents: 'none',
            opacity: '0',
            transition: 'opacity 0.2s',
            background: 'white',
            border: '1px solid #ccc',
            borderRadius: '5px',
            padding: '2px 6px',
            fontSize: 'var(--fs-xs, 11px)',
            lineHeight: '1.4',
            whiteSpace: 'nowrap',
            color: '#333',
            boxShadow: '0 2px 6px rgba(0, 0, 0, 0.12)',
        } as Partial<CSSStyleDeclaration>);
        document.body.appendChild(el);
    }
    return el;
};

const showRadarTooltip = (anchor: SVGCircleElement, content: string, borderColor: string) => {
    const tip = getRadarTooltip();
    tip.textContent = content;
    tip.style.borderColor = borderColor || '#ccc';

    const GAP = 8;     // Distance between point and tooltip
    const EDGE = 8;    // Minimum distance from the window edges
    const point = anchor.getBoundingClientRect();
    const box = tip.getBoundingClientRect();

    let left = point.left + point.width / 2 - box.width / 2;
    left = Math.max(EDGE, Math.min(left, window.innerWidth - box.width - EDGE));
    let top = point.top - box.height - GAP;
    if (top < EDGE) top = point.bottom + GAP;   // Not enough room above → show below

    tip.style.left = `${left}px`;
    tip.style.top = `${top}px`;
    tip.style.opacity = '1';
};

const hideRadarTooltip = () => {
    const tip = document.getElementById(RADAR_TOOLTIP_ID);
    if (tip) tip.style.opacity = '0';
};

export const createRadarChart = (
  id: string,
  data: VisualizationTypes.RadarChartTypes.DataList[],
  options?: Partial<RadarChartConfig>
) => {
    const cfg:RadarChartConfig = {
        w: 600,				// Width of the circle
        h: 600,				// Height of the circle
        margin: { top: 20, right: 20, bottom: 20, left: 20 }, // The margins of the SVG
        levels: 4,				// How many levels or inner circles should there be drawn
        maxValue: 0, 			// What is the value that the biggest circle will represent
        labelFactor: 1.1, 	// How much farther than the radius of the outer circle should the labels be placed
        wrapWidth: 60, 		// The number of pixels after which a label needs to be given a new line
        opacityArea: 0.3, 	// The opacity of the area of the blob
        dotRadius: 2, 			// The size of the colored circles of each blob
        opacityCircles: 0.1, 	// The opacity of the circles of each blob
        strokeWidth: 2, 		// The width of the stroke around each blob
        roundStrokes: true,	// If true the area and stroke will follow a round path (cardinal-closed)
        showLabel: false,  // Whether to show the label of each axis
        color: scaleOrdinal(schemeCategory10)	// Color function
       };

       // Put all of the options into a variable called cfg
       if ('undefined' !== typeof options) {
         for (const i in options) {
           if ('undefined' !== typeof options[i]) { cfg[i] = options[i]; }
         }
       }

        // Compute the max value
        let maxValue = Math.max(
            cfg.maxValue ?? 0,
            d3.max(data, (blob: VisualizationTypes.RadarChartTypes.DataList) =>
                d3.max(blob.dataPointList, (o: VisualizationTypes.RadarChartTypes.DataPoint) => o.value) ?? 0
            ) ?? 0
        );

        // Round up to the nearest integer, add extra padding (e.g. 10% of the max value), then make sure it is a multiple of 0.5
        maxValue = Math.ceil(maxValue * 1.1 / 0.5) * 0.5;

        // Names of each axis
        const allAxis = data[0].dataPointList?.map((d: VisualizationTypes.RadarChartTypes.DataPoint) => d.axis) ?? [];

        const total = allAxis.length;
        const radius = Math.min(cfg.w/2, cfg.h/2); 	// Radius of the outermost circle
        const Format = d3.format('.2f');			 	// Percentage formatting
        const angleSlice = Math.PI * 2 / total;		// The width in radians of each "slice"

        // Scale for the radius
        const rScale = scaleLinear()
           .range([0, radius])
           .domain([0, maxValue]);

        const axisValues: VisualizationTypes.RadarChartTypes.AxisValues = {}; // Object to hold arrays of values by axis

        // Populate axisValues with values for each axis
        data.forEach((blob) => {
            blob.dataPointList.forEach((point) => {
            if (!axisValues[point.axis]) {
                axisValues[point.axis] = [];
            }
            axisValues[point.axis].push(point.value);
            });
        });

        // Compute max for each axis
        const axisMaxValues: VisualizationTypes.RadarChartTypes.MaxAxisValues = {};
        // Round up to the nearest integer, add extra padding (e.g. 10% of the max value), then make sure it is a multiple of 0.5
        Object.keys(axisValues).forEach((axis) => {
            axisMaxValues[axis] =  Math.ceil(d3.max(axisValues[axis]) as number * 1.1 / 0.5) * 0.5;
        });

        const scalesDict: VisualizationTypes.RadarChartTypes.ScalesDict = {};

        Object.keys(axisMaxValues).forEach(axis => {
            scalesDict[axis] = d3.scaleLinear()
                            .range([0, radius])
                            .domain([0, axisMaxValues[axis]]);
        });

       // Remove whatever chart with the same id/class was present before
       d3.select(id).select('svg').remove();

       // Initiate the radar chart SVG
       const svg = d3.select(id).append('svg')
               .attr('width',  cfg.w + cfg.margin.left + cfg.margin.right)
               .attr('height', cfg.h + cfg.margin.top + cfg.margin.bottom)
               .attr('class', 'radar'+id)
               .style('background', 'transparent') // Keep the background transparent so it does not block events underneath
               .style('pointer-events', 'none'); // The SVG itself does not intercept events
       // Append a g element
       const g = svg.append('g')
               .attr('transform', 'translate(' + (cfg.w/2 + cfg.margin.left) + ',' + (cfg.h/2 + cfg.margin.top) + ')');

       // Wrapper for the grid & axes
       const axisGrid = g.append('g').attr('class', 'axisWrapper');

       // Draw the background circles
       axisGrid.selectAll('.levels')
          .data(d3.range(1, (cfg.levels+1)).reverse())
          .enter()
           .append('circle')
           .attr('class', 'gridCircle')
           .attr('r', function(d, i) {return radius/cfg.levels*d;})
           .style('fill', 'white')
           .style('stroke', '#D5D5CC');

       // Create the straight lines radiating outward from the center
       const axis = axisGrid.selectAll('.axis')
           .data(allAxis)
           .enter()
           .append('g')
           .attr('class', 'axis');
       // Append the lines
       axis.append('line')
           .attr('x1', 0)
           .attr('y1', 0)
           .attr('x2', function(d, i) { return rScale(maxValue*1) * Math.cos(angleSlice*i - Math.PI/2); })
           .attr('y2', function(d, i) { return rScale(maxValue*1) * Math.sin(angleSlice*i - Math.PI/2); })
           .attr('class', 'line')
           .style('stroke', '#D5D5CC')
           .style('stroke-width', '1px');

       // Append the labels at each axis
       if (cfg.showLabel===true) {
            axis.append('text')
                .attr('class', 'legend')
                .style('font-size', 'var(--fs-2xs)')
                .attr('text-anchor', 'middle')
                .attr('dy', '0.35em')
                .attr('x', function(d, i) { return rScale(maxValue * cfg.labelFactor) * Math.cos(angleSlice*i - Math.PI/2); })
                .attr('y', function(d, i) { return rScale(maxValue * cfg.labelFactor) * Math.sin(angleSlice*i - Math.PI/2); })
                .text(function(d) {return d;})
                .call(wrap, cfg.wrapWidth);
       }

       // The radial line function
       const radarLine = d3.lineRadial<VisualizationTypes.RadarChartTypes.DataPoint>()
                .curve(d3.curveLinearClosed) // Replaces .interpolate("linear-closed")
                .radius(d => {
                    // Check if a specific scale for this axis exists in scalesDict
                    const specificScale = scalesDict[d.axis];
                    // If a specific scale is found, use it; otherwise, use rScale
                    return specificScale ? specificScale(d.value) : rScale(d.value);
                })
                .angle((d, i) => i * angleSlice);

       if (cfg.roundStrokes) {
            radarLine.curve(d3.curveCardinalClosed);
       }

       // Create a wrapper for the blobs
       const blobWrapper = g.selectAll('.radarWrapper')
           .data(data)
           .enter().append('g')
           .attr('class', 'radarWrapper');

       // Append the backgrounds
       blobWrapper
           .append('path')
           .attr('class', 'radarArea')
           .attr('d', function(d, i) { return radarLine(d.dataPointList); })
           .style('fill', function(d, i) {
                if (typeof cfg.color === 'function') {
                    // If color is a ScaleOrdinal
                    return cfg.color(d.attr);
                } else {
                    // If color is a Record<string, string>
                    return cfg.color[d.attr];
                }
            })
           .style('fill-opacity', cfg.opacityArea)
           .style('pointer-events', 'all')
           .on('mouseover', function (event, d) {
           })
           .on('mouseout', function() {
           });

       // Create the outlines
       blobWrapper.append('path')
           .attr('class', 'radarStroke')
           .attr('d', function(d, i) { return radarLine(d.dataPointList); })
           .style('stroke-width', cfg.strokeWidth + 'px')
           .style('stroke', function(d, i) {
                if (typeof cfg.color === 'function') {
                    // If color is a ScaleOrdinal
                    return cfg.color(d.attr);
                } else {
                    // If color is a Record<string, string>
                    return cfg.color[d.attr];
                }
            })
           .style('fill', 'none')
           .style('filter', 'url(#glow)');

       // Append the circles
       blobWrapper.selectAll('.radarCircle')
           .data(function(d, i) { return d.dataPointList; })
           .enter().append('circle')
           .attr('class', 'radarCircle')
           .attr('r', cfg.dotRadius)
           .attr('cx', function(d, i) {
                const specificScale = scalesDict[d.axis]? scalesDict[d.axis]: rScale;
                return specificScale(d.value) * Math.cos(angleSlice*i - Math.PI/2);
            })
           .attr('cy', function(d, i) {
                const specificScale = scalesDict[d.axis]? scalesDict[d.axis]: rScale;
                return specificScale(d.value) * Math.sin(angleSlice*i - Math.PI/2);
            })
           .style('fill', function(d) {
            if (typeof cfg.color === 'function') {
                // If color is a ScaleOrdinal
                return cfg.color(d.attr);
            } else {
                // If color is a Record<string, string>
                return cfg.color[d.attr];
            }
        })
           .style('fill-opacity', 0.8);

       // Wrapper for the invisible circles on top
       const blobCircleWrapper = g.selectAll('.radarCircleWrapper')
           .data(data)
           .enter().append('g')
           .attr('class', 'radarCircleWrapper');

       // Append a set of invisible circles on top for the mouseover pop-up
       blobCircleWrapper.selectAll('.radarInvisibleCircle')
           .data(function(d, i) { return d.dataPointList; })
           .enter().append('circle')
           .attr('class', 'radarInvisibleCircle')
           .attr('r', cfg.dotRadius*1.5)
            .attr('cx', function(d, i) {
                    const specificScale = scalesDict[d.axis]? scalesDict[d.axis]: rScale;
                    return specificScale(d.value) * Math.cos(angleSlice*i - Math.PI/2);
                })
            .attr('cy', function(d, i) {
                    const specificScale = scalesDict[d.axis]? scalesDict[d.axis]: rScale;
                    return specificScale(d.value) * Math.sin(angleSlice*i - Math.PI/2);
                })
           .style('fill', 'none')
           .style('pointer-events', 'all') // Make sure the radar chart interaction points can receive events
           .style('cursor', 'pointer') // Set the cursor to a pointer on hover
           .on('mouseover', function() {
                // Get the data bound to the current element
                const dataPoint = d3.select(this).datum() as VisualizationTypes.RadarChartTypes.DataPoint;
                const borderColor = (typeof cfg.color === 'function')
                    ? cfg.color(dataPoint.attr)          // ScaleOrdinal
                    : cfg.color[dataPoint.attr];         // Record<string, string>
                showRadarTooltip(
                    this as SVGCircleElement,
                    `${dataPoint.axis}: ${Format(dataPoint.value)}`,
                    borderColor,
                );
           })
           .on('mouseout', function() {
                hideRadarTooltip();
           });

       // Taken from http://bl.ocks.org/mbostock/7555321
       // Wraps SVG text
       function wrap(text: d3.Selection<SVGTextElement, string, SVGGElement, unknown>, width: number) {
         text.each(function(this: SVGTextElement) {
           let text = d3.select(this),
               words = text.text().split(/\s+/).reverse(),
               word: string | undefined,
               line: string[] = [], // Explicitly declare the type
               lineNumber = 0,
               lineHeight = 1.4, // ems
               y = text.attr('y'),
               x = text.attr('x'),
               dy = parseFloat(text.attr('dy')),
               tspan = text.text(null).append('tspan').attr('x', x).attr('y', y).attr('dy', dy + 'em');

           while ((word = words.pop())) {
             line.push(word);
             tspan.text(line.join(' '));
             const node = tspan.node(); // Store the result of node
             if (node && node.getComputedTextLength() > width) {
               line.pop();
               tspan.text(line.join(' '));
               line = [word];
               tspan = text.append('tspan').attr('x', x).attr('y', y).attr('dy', ++lineNumber * lineHeight + dy + 'em').text(word);
             }
           }
         });
       } // wrap

}; // RadarChart
