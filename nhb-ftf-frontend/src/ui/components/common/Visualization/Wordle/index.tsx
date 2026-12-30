import { FunctionComponent as FC, useState, useRef, useEffect, useCallback } from 'react';
import { useSelector } from 'react-redux'; // To call action creators
import { createPortal } from 'react-dom';
import { getNodeGroupWordleAPI } from '../../../../../router/api';
import { State } from '../../../../../state';
import * as d3 from 'd3';
import cloud from 'd3-cloud';
import './index.scss';

import { MainViewTypes, VisualizationTypes } from '../../../../../types/data';
import {
  CitationFlowType,
  EntityType,
  ImpactType,
  grantFieldCode2Name,
  cpcCode2Name,
  meshCode2Name,
  paperFieldCode2Name,
} from '../../../../../types/data.global';
import { visualizationStyle } from '../../../../../types/style.global';

interface WordleProps {
    totalWordleData: MainViewTypes.TotalWordleData;
}

// Style variables (constant: kept outside the component so effects need not list them)
const WORDLE_SIZE = visualizationStyle.Wordle.wordSize;
const FONT_SIZE_RANGE = visualizationStyle.Wordle.fontSizeRange;
const PADDING = visualizationStyle.Wordle.padding;
const MAX_REQUESTS = 3; // Requests of one word cloud before giving up on errors
const emptyWordleData: MainViewTypes.EntityWordleDataUnit = {
    fieldCode: '',
    fieldName: '',
    data: []
};

const Wordle: FC<WordleProps> = (props) => {

    const { totalWordleData } = props;

    // Data reducer
    const isShowWordle: boolean = useSelector((state: State) => state.uiReducer?.isShowWordle) as boolean;
    const wordlePosition: { left: number, top: number } = useSelector((state: State) => state.uiReducer?.wordlePosition) as { left: number, top: number };
    const wordleEntity: { entity: string, fieldID: string } = useSelector((state: State) => state.uiReducer?.wordleEntity) as { entity: string, fieldID: string };
    const citationFlowType: string = useSelector((state: State) => state.uiReducer?.citationFlowType) as string;
    const impactType: string = useSelector((state: State) => state.uiReducer?.impactType) as string;
    const selectedImpactEntityField: { [entity: string]: string } = useSelector((state: State) => state.uiReducer?.selectedImpactEntityField) as { [entity: string]: string };
    const predictionSearchResult: MainViewTypes.PredictionSearchResult = useSelector((state: State) => state.dataReducer?.predictionSearchResult) as MainViewTypes.PredictionSearchResult;

    // State variables
    const [, setWordleData] = useState<MainViewTypes.EntityWordleDataUnit>({
        fieldCode: '',
        fieldName: '',
        data: []
    });

    const wordleRef = useRef<SVGSVGElement>(null);
    const wordleOpacity: number = (isShowWordle) ? 1 : 0;

    // "Impact node x grant group" word clouds are computed by the backend on demand (`/api/get_node_group_wordle`).
    // Results are cached per query; when one arrives, `nodeGroupWordleVersion` re-runs the render effect below.
    const nodeGroupWordleCache = useRef<Map<string, MainViewTypes.NodeGroupWordleResponse>>(new Map());
    const nodeGroupWordlePending = useRef<Set<string>>(new Set());
    const [nodeGroupWordleVersion, setNodeGroupWordleVersion] = useState(0);
    const nodeGroupWordleReqId = totalWordleData?.nodeGroupWordleReqId;
    // Latest reqId, read by fetches that finish later
    const latestNodeGroupWordleReqId = useRef(nodeGroupWordleReqId);
    latestNodeGroupWordleReqId.current = nodeGroupWordleReqId;

    // A new main view result: forget the cells of the previous one
    useEffect(() => {
        nodeGroupWordleCache.current.clear();
        nodeGroupWordlePending.current.clear();
    }, [nodeGroupWordleReqId]);

    // Returns the cell's word cloud if it is already loaded; otherwise starts loading it and returns undefined
    const getNodeGroupWordle = useCallback((
        flow: MainViewTypes.NodeGroupWordleQuery['flow'],
        impactTypeShort: MainViewTypes.NodeGroupWordleQuery['impactType'],
        entity: string | undefined,
        fieldCode: string | undefined,
        grantGroup: string,
    ): MainViewTypes.EntityWordleDataUnit | undefined => {
        if (!nodeGroupWordleReqId || !entity || fieldCode === undefined) return undefined;
        const query: MainViewTypes.NodeGroupWordleQuery = {
            reqId: nodeGroupWordleReqId, flow, impactType: impactTypeShort, entity, fieldCode: String(fieldCode), grantGroup: String(grantGroup),
        };
        const key = JSON.stringify(query);
        const cached = nodeGroupWordleCache.current.get(key);
        if (cached) {
            return (cached.status === 'ok' && cached.wordle) ? cached.wordle : undefined;
        }
        if (!nodeGroupWordlePending.current.has(key)) {
            nodeGroupWordlePending.current.add(key);
            const isOutdated = () => query.reqId !== latestNodeGroupWordleReqId.current; // A newer main view result arrived meanwhile
            const load = async () => {
                let response = await getNodeGroupWordleAPI(query);
                for (let attempt = 1; attempt < MAX_REQUESTS && response.status === 'error'; attempt++) {
                    await new Promise((resolve) => setTimeout(resolve, attempt * 1000)); // Wait 1 s, then 2 s
                    if (isOutdated()) return;
                    response = await getNodeGroupWordleAPI(query);
                }
                if (isOutdated()) return;
                nodeGroupWordlePending.current.delete(key);
                if (response.status === 'expired') {
                    console.warn('Word cloud data of this main view expired: reload the main view to see it');
                }
                nodeGroupWordleCache.current.set(key, response); // Errors too: otherwise the next render would request it again, without end
                setNodeGroupWordleVersion((v) => v + 1);
            };
            load();
        }
        return undefined;
    }, [nodeGroupWordleReqId]);

    // Render visualization
    useEffect(() => {
        let curWordleData:MainViewTypes.EntityWordleDataUnit = {
            fieldCode: '',
            fieldName: '',
            data: []
        };
        let wordleTitle = '';
        if (wordleEntity.entity === EntityType.GRANT) {
            if (citationFlowType === CitationFlowType.HISTORICAL) {
                if (impactType === ImpactType.DIRECT_IMPACT) {
                    if (Object.keys(selectedImpactEntityField).length === 0) {
                        curWordleData = totalWordleData['grantHistoricalFlow']['wordleData']['data']['directImpact']['totalWordleData'].find((item) => String(item.fieldCode) ===  wordleEntity.fieldID) ?? emptyWordleData;
                        const fieldCode = totalWordleData['grantHistoricalFlow']['wordleData']['data']['directImpact']['totalWordleData'].find((item) => String(item.fieldCode) === wordleEntity.fieldID)?.fieldName ?? '';
                        wordleTitle = grantFieldCode2Name[fieldCode] ?? '';

                        setWordleData(curWordleData);
                    }
                    else {
                        // Impact node x grant group: loaded on demand
                        const nodeGroupWordle = getNodeGroupWordle('historical', 'direct', Object.keys(selectedImpactEntityField)[0], Object.values(selectedImpactEntityField)[0], wordleEntity.fieldID);
                        curWordleData = nodeGroupWordle ?? emptyWordleData;
                        wordleTitle = grantFieldCode2Name[nodeGroupWordle?.fieldName ?? ''] ?? '';

                        setWordleData(curWordleData);
                    }
                }
                else {
                    // Indirect impact
                    if (Object.keys(selectedImpactEntityField).length === 0) {
                        curWordleData = totalWordleData['grantHistoricalFlow']['wordleData']['data']['indirectImpact']['totalWordleData'].find((item) => String(item.fieldCode) ===  wordleEntity.fieldID) ?? emptyWordleData;
                        const fieldCode = totalWordleData['grantHistoricalFlow']['wordleData']['data']['indirectImpact']['totalWordleData'].find((item) => String(item.fieldCode) === wordleEntity.fieldID)?.fieldName ?? '';
                        wordleTitle = grantFieldCode2Name[fieldCode] ?? '';

                        setWordleData(curWordleData);
                    }
                    else {
                        // Impact node x grant group: loaded on demand
                        const nodeGroupWordle = getNodeGroupWordle('historical', 'indirect', Object.keys(selectedImpactEntityField)[0], Object.values(selectedImpactEntityField)[0], wordleEntity.fieldID);
                        curWordleData = nodeGroupWordle ?? emptyWordleData;
                        wordleTitle = grantFieldCode2Name[nodeGroupWordle?.fieldName ?? ''] ?? '';

                        setWordleData(curWordleData);
                    }
                }
            }
            else if (citationFlowType === CitationFlowType.PREDICTION) {
                if (impactType === ImpactType.DIRECT_IMPACT) {
                    if (predictionSearchResult.fieldIDList.length === 0) {
                        curWordleData = totalWordleData['grantPredictionFlow']['wordleData']['data']['directImpact']['totalWordleData'].find((item) => String(item.fieldCode) ===  wordleEntity.fieldID) ?? emptyWordleData;
                        const fieldCode = totalWordleData['grantPredictionFlow']['wordleData']['data']['directImpact']['totalWordleData'].find((item) => String(item.fieldCode) === wordleEntity.fieldID)?.fieldName ?? '';
                        wordleTitle = grantFieldCode2Name[fieldCode] ?? '';

                        setWordleData(curWordleData);
                    }
                    else {
                        // Predicted impact node x grant group: loaded on demand
                        const nodeGroupWordle = getNodeGroupWordle('predicted', 'direct', predictionSearchResult.entity, predictionSearchResult.fieldIDList[0], wordleEntity.fieldID);
                        curWordleData = nodeGroupWordle ?? emptyWordleData;
                        wordleTitle = grantFieldCode2Name[nodeGroupWordle?.fieldName ?? ''] ?? '';

                        setWordleData(curWordleData);
                    }
                }
                else {
                    // Indirect impact
                    if (predictionSearchResult.fieldIDList.length === 0) {
                        curWordleData = totalWordleData['grantPredictionFlow']['wordleData']['data']['indirectImpact']['totalWordleData'].find((item) => item.fieldCode ===  wordleEntity.fieldID) ?? emptyWordleData;
                        const fieldCode = totalWordleData['grantPredictionFlow']['wordleData']['data']['indirectImpact']['totalWordleData'].find((item) => item.fieldCode === wordleEntity.fieldID)?.fieldName ?? '';
                        wordleTitle = grantFieldCode2Name[fieldCode];

                        setWordleData(curWordleData);
                    }
                    else {
                        // Predicted impact node x grant group: loaded on demand
                        const nodeGroupWordle = getNodeGroupWordle('predicted', 'indirect', predictionSearchResult.entity, predictionSearchResult.fieldIDList[0], wordleEntity.fieldID);
                        curWordleData = nodeGroupWordle ?? emptyWordleData;
                        wordleTitle = grantFieldCode2Name[nodeGroupWordle?.fieldName ?? ''] ?? '';

                        setWordleData(curWordleData);
                    }
                }
            }
        }
        else if (wordleEntity.entity === EntityType.PAPER) {
            const paperWordleData = totalWordleData['directImpact'].find((item) => item.entityType === 'paper');
            if (paperWordleData) {
                curWordleData = paperWordleData['wordleData'].find((item) => item.fieldCode === wordleEntity.fieldID) ?? emptyWordleData;
                const fieldCode = paperWordleData['wordleData'].find((item) => item.fieldCode === wordleEntity.fieldID)?.fieldName ?? '';
                const lowestFieldLevelCode = fieldCode.split('-').pop();
                wordleTitle = lowestFieldLevelCode ? paperFieldCode2Name[lowestFieldLevelCode] : fieldCode;
            }
            setWordleData(curWordleData);
        }
        else if (wordleEntity.entity === EntityType.PATENT) {
            if (impactType === ImpactType.DIRECT_IMPACT) {
                const patentWordleData = totalWordleData['directImpact'].find((item) => item.entityType === 'patent');
                if (patentWordleData) {
                    curWordleData = patentWordleData['wordleData'].find((item) => item.fieldCode === wordleEntity.fieldID) ?? emptyWordleData;
                    const fieldCode = patentWordleData['wordleData'].find((item) => item.fieldCode === wordleEntity.fieldID)?.fieldName ?? '';
                    wordleTitle = cpcCode2Name[fieldCode];
                }
                setWordleData(curWordleData);
            }
            else {
                const patentWordleData = totalWordleData['indirectImpact'].find((item) => item.entityType === 'patent');
                if (patentWordleData) {
                    curWordleData = patentWordleData['wordleData'].find((item) => item.fieldCode === wordleEntity.fieldID) ?? emptyWordleData;
                    const fieldCode = patentWordleData['wordleData'].find((item) => item.fieldCode === wordleEntity.fieldID)?.fieldName ?? '';
                    wordleTitle = cpcCode2Name[fieldCode];
                }
                setWordleData(curWordleData);
            }
        }
        else if (wordleEntity.entity === EntityType.CLINICAL_TRIAL) {
            if (impactType === ImpactType.DIRECT_IMPACT) {
                const clinicalTrialWordleData = totalWordleData['directImpact'].find((item) => item.entityType === 'clinical_trial');
                if (clinicalTrialWordleData) {
                    curWordleData = clinicalTrialWordleData['wordleData'].find((item) => item.fieldCode === wordleEntity.fieldID) ?? emptyWordleData;
                    const fieldCode = clinicalTrialWordleData['wordleData'].find((item) => item.fieldCode === wordleEntity.fieldID)?.fieldName ?? '';
                    wordleTitle = meshCode2Name[fieldCode];
                }
                setWordleData(curWordleData);
            }
            else {
                const clinicalTrialWordleData = totalWordleData['indirectImpact'].find((item) => item.entityType === 'clinical_trial');
                if (clinicalTrialWordleData) {
                    curWordleData = clinicalTrialWordleData['wordleData'].find((item) => item.fieldCode === wordleEntity.fieldID) ?? emptyWordleData;
                    const fieldCode = clinicalTrialWordleData['wordleData'].find((item) => item.fieldCode === wordleEntity.fieldID)?.fieldName ?? '';
                    wordleTitle = meshCode2Name[fieldCode];
                }
                setWordleData(curWordleData);
            }
        }
        else if (wordleEntity.entity === EntityType.POLICY) {
            const policyWordleData = totalWordleData['indirectImpact'].find((item) => item.entityType === 'policy');
            if (policyWordleData) {
                curWordleData = policyWordleData['wordleData'].find((item) => item.fieldCode === wordleEntity.fieldID) ?? emptyWordleData;
                wordleTitle = policyWordleData['wordleData'].find((item) => item.fieldCode === wordleEntity.fieldID)?.fieldName ?? '';
            }
            setWordleData(curWordleData);
        }
        else if (wordleEntity.entity === EntityType.NEWSFEED) {
            const newsfeedWordleData = totalWordleData['indirectImpact'].find((item) => item.entityType === 'newsfeed');
            if (newsfeedWordleData) {
                curWordleData = newsfeedWordleData['wordleData'].find((item) => item.fieldCode === wordleEntity.fieldID) ?? emptyWordleData;
                wordleTitle = newsfeedWordleData['wordleData'].find((item) => item.fieldCode === wordleEntity.fieldID)?.fieldName ?? '';
            }
            setWordleData(curWordleData);
        }
        if (curWordleData && curWordleData.data.length > 0) {
          // Flatten the data and extract all frequency values
            const frequencies = curWordleData.data.map(dataUnit => dataUnit.frequency);

            // Compute the min and max values
            const maxFrequency = Math.max(...frequencies);
            const minFrequency = Math.min(...frequencies);

            // Define the scaleLinear scale
            const fontSizeScale = d3.scalePow()
                                    .domain([minFrequency, maxFrequency]) // Set the input domain dynamically
                                    .range([FONT_SIZE_RANGE[0], FONT_SIZE_RANGE[1]]) // Output range; adjust as needed
                                    .exponent(0.5); // Exponent value; adjust as needed

            const words: VisualizationTypes.WordleTypes.Word[] = curWordleData.data.map(dataUnit => ({
                text: dataUnit.word, // Access the word property directly
                size: fontSizeScale(dataUnit.frequency), // Call fontSizeScale to compute the size
                // If the timeline is not empty, use the original timeline; otherwise use the default value
                timeline: dataUnit.timeline.length !== 0 ? dataUnit.timeline : [{ time: '', value: 0 }]
            }));

            const wordleColor = wordleEntity.entity === EntityType.GRANT ? (citationFlowType === CitationFlowType.HISTORICAL ? '#B08968' : '#AE7BAC') : '#B08968';
            const wordleTitleBgColor = 'white';

            const svgElementRoot = d3.select(wordleRef.current);
            svgElementRoot.selectAll('*').remove(); // Clear previous wordle

            const wordleMargin = 20;
            const svgElement = svgElementRoot
                .append('g')
                .attr('transform', `translate(${wordleMargin}, ${wordleMargin})`); // Adjust as needed

            // Add the definitions of the mask and border
            const defs = svgElement.append('defs');

            // Define a mask
            defs.append('clipPath')
                .attr('id', 'wordleMask')
                .append('circle')
                .attr('cx', 0)
                .attr('cy', 0)
                .attr('r', WORDLE_SIZE / 2); // Make the mask radius slightly smaller than the border radius

            // Add a circular border
            const borderGap = 15;
            svgElement.append('circle')
                .attr('id', 'wordle_border')
                .attr('cx', WORDLE_SIZE / 2 + 2*borderGap)
                .attr('cy', WORDLE_SIZE / 2 + 2*borderGap)
                .attr('r', WORDLE_SIZE / 2 + borderGap) // Border radius
                .style('fill', 'white')
                .style('stroke', '#AB9587')
                .style('stroke-width', '1');

            const svg = svgElement
                .append('g')
                .attr('transform', `translate(${WORDLE_SIZE/2 + 2*borderGap}, ${WORDLE_SIZE/2 + 2*borderGap})`) // Adjust as needed
                .attr('clip-path', 'url(#wordleMask)'); // Apply the mask

            const txr = (WORDLE_SIZE/ 2) * 1.1 + 1*borderGap;
            const x = (WORDLE_SIZE / 2) * 1.00 + 2*borderGap;
            const y = (WORDLE_SIZE / 2) * 1.00 + 2*borderGap;

            // Add temporary text to measure its length
            const TITLE_FONT_SIZE = 16;
            const tempText = svgElement.append('text')
            .text(wordleTitle)
            .style('font-size', TITLE_FONT_SIZE)
            .style('font-family', 'var(--app-font)')
            .style('font-weight', 700)
            .attr('opacity', 0); // Make the text invisible

            const tempNode = tempText.node();
            const textLength = tempNode ? tempNode.getComputedTextLength() : 0;
            const fullCircumference = 2 * Math.PI * txr;

            // Remove the temporary text
            tempText.remove();

            // Update the text proportion and angle calculation
            const textProportion = textLength / fullCircumference;

            // Create a linear scale that maps the text length proportion to an angle
            const angleScale = d3.scaleLinear()
                .domain([-0.5, 0.5]) // Text length proportion, from 0 to 1
                .range([-Math.PI, Math.PI]); // Angle range of the full arc

            const startAngle = angleScale(-textProportion / 2 * 1); // Center the text
            const endAngle = angleScale(textProportion / 2 * 1);

            const textBgArc = d3.arc();
            const textBgArcPath = textBgArc({
                innerRadius: txr+2,
                outerRadius: txr+15,
                startAngle: startAngle,
                endAngle: endAngle
                });

            // Draw the new arc path
            svgElement.append('path')
            .attr('d', textBgArcPath)
            .attr('id', 'TextBgArc')
            .attr('transform', `translate(${x}, ${y})`)
            .attr('fill', 'none')
            .attr('text-anchor', 'middle')
            .attr('alignment-baseline', 'central')
            .style('stroke', wordleTitleBgColor)
            .style('stroke-opacity', 0.7)
            .style('stroke-width', '20');

            const arc = d3.arc();
            const arcPath = arc({
                innerRadius: txr,
                outerRadius: txr,
                startAngle: -Math.PI,
                endAngle: Math.PI
                });

            svgElement.append('path')
            .attr('d', arcPath)
            .attr('id', 'textArc')
            .attr('transform', `translate(${x}, ${y})`)
            .attr('fill', 'none')
            .attr('stroke', 'none');

            svgElement.append('text')
            .attr('x', Math.PI * txr)
            .attr('fill', wordleColor)
            .attr('fill-opacity', 0.8)
            .style('font-size', 16)
            .style('font-size', 20)
            .style('class', 'title')
            .style('font-family', 'var(--app-font)')
            .style('font-weight', 700) // Set the font
            .attr('text-anchor', 'middle')
            .attr('alignment-baseline', 'central')
            .append('textPath')
            .attr('href', '#textArc')
            .text(wordleTitle);

            const draw = (drawnWords: VisualizationTypes.WordleTypes.CloudWord[]) => {
                // Filter out words whose text property is undefined
                const words = drawnWords.filter(d => d.text !== undefined).map((d, index) => ({
                    ...d,
                    text: d.text as string, // Assert that text is not undefined
                    id: `word-${d.text}-${index}`, // Assign a unique ID to each word
                }));

                svg.selectAll('text')
                    .data(words)
                    .enter().append('text')
                    .attr('class', 'wordle_words')
                    .style('font-family', 'Impact')
                    .style('stroke-width', 0)
                    .attr('id', d => d.id) // Use the assigned ID as the attribute
                    .style('fill-opacity', 0.75)
                    .style('fill', wordleColor)
                    .attr('text-anchor', 'middle')
                    .style('font-size', d => `${d.size}px`)
                    .attr('transform', d => `translate(${[d.x, d.y]})rotate(${d.rotate})`)
                    .text(d => d.text)
                    .on('click', (event, d) => {
                    });

                // Sparkline
                // Draw the sparkline for the top three words
                const topThreeWords = words.slice(0, 5); // Take the top three words

                topThreeWords.forEach(word => {
                    const wordElement = document.getElementById(word.id); // Explicitly specify the type as SVGTextElement

                    if (wordElement instanceof SVGTextElement) { // Check that wordElement is not null
                        const bbox = wordElement.getBBox(); // Get the bounding box of the word element
                        const lineWidth = bbox.width; // Use the word width as the line width
                        const lineHeight = 0.8 * bbox.height; // Use the word height to compute the max line height

                        let lineData: MainViewTypes.WordleTimelineDataUnit[] = word.timeline; // Get the timeline data for this word

                        // Fixed time range 2005-2021
                        lineData = lineData.filter((dataUnit: any) => dataUnit.time >= 2005);
                        const xScale = d3.scaleLinear()
                            .domain([2005, 2021]) // Range of the timeline values
                            .range([0, lineWidth]); // The SVG y axis increases from top to bottom

                        // Create a scale that maps the timeline values to the line width and height
                        const maxYValue = d3.max(lineData.map(d => d.value ?? 0)) ?? 0;

                        const yScale = d3.scaleLinear()
                            .domain([0, maxYValue]) // Range of the timeline values
                            .range([lineHeight, 0]); // The SVG y axis increases from top to bottom

                        const line = d3.line< MainViewTypes.WordleTimelineDataUnit>()
                            .x((d) => xScale(parseInt(d.time))) // Divide the line evenly
                            .y(d => yScale(d.value))
                            .curve(d3.curveMonotoneX); // Use a smooth curve

                        // Draw the sparkline
                        svg.attr('class', 'wordle_sparkline')
                            .append('path')
                            .datum(lineData)
                            .attr('fill', 'none')
                            .style('stroke-opacity', 0.7)
                            .style('stroke', wordleColor)
                            .attr('stroke-width', 3.6) // Line width
                            .attr('d', line)
                            .attr('transform', `translate(${word.x - lineWidth / 2}, ${word.y - lineHeight*0.8})`);
                    }
                }
            );

            };

            cloud().size([WORDLE_SIZE, WORDLE_SIZE])
                .words(words)
                .padding(PADDING)
                .rotate(() => 0)
                .fontSize(d => d.size ?? 10)
                .random(() => 0.7) // Fixed random seed to keep the layout consistent; 0.7 -> historical, 0.4/0.6/0.9 -> prediction
                .timeInterval(Infinity) // Disable animation and compute the full layout
                .on('end', drawnWords => draw(drawnWords as VisualizationTypes.WordleTypes.CloudWord[])) // Use a type assertion to make sure the types match
                .start();
        }
        else {
            // Nothing to show (still loading, failed or empty): do not leave the previous word cloud on screen
            d3.select(wordleRef.current).selectAll('*').remove();
        }
    }, [totalWordleData, wordleEntity, citationFlowType, impactType, selectedImpactEntityField, predictionSearchResult.entity, predictionSearchResult.fieldIDList, getNodeGroupWordle, nodeGroupWordleVersion]);

    // Rendered on <body> with fixed positioning, so no panel clips it and it sits above
    // everything. wordlePosition is the cursor position (+24 px) in viewport coordinates.
    // Put the cloud beside the cursor, flip to the other side near the right edge, and
    // keep it inside the window.
    const boxSize = WORDLE_SIZE + 130;
    const margin = 8;
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;
    let boxLeft = wordlePosition.left;
    if (boxLeft + boxSize > viewportW - margin) {
      boxLeft = wordlePosition.left - 48 - boxSize; // Left of the cursor
    }
    boxLeft = Math.max(margin, Math.min(boxLeft, viewportW - boxSize - margin));
    let boxTop = wordlePosition.top - 24 - boxSize / 2; // Vertically centred on the cursor
    boxTop = Math.max(margin, Math.min(boxTop, viewportH - boxSize - margin));

    return createPortal(
      <div className="wordle" style={{
        pointerEvents: 'none',
        left: boxLeft,
        top: boxTop,

        opacity: wordleOpacity,
        zIndex: wordleOpacity === 0 ? -10 : 2000,
        width: boxSize,
        height: boxSize,
      }} >
        <svg ref={wordleRef} width={boxSize} height={boxSize} className="wordle-content"
        ></svg>
      </div>,
      document.body
    );
  };

export default Wordle;
