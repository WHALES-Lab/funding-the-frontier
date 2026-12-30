import { GrantSelection } from '../../../types/grantSelection';
import React, { FunctionComponent as FC, useRef, useState, useEffect, useCallback } from 'react';
import { useSelector, useDispatch } from 'react-redux'; // To call action creators
import { bindActionCreators } from 'redux';
import { State, actionCreators } from '../../../state';
import './index.scss';

import { Spin } from 'antd';
import { select, zoom } from 'd3';
import { DownCircleOutlined } from '@ant-design/icons';
import _ from 'lodash';
import seedrandom from 'seedrandom';
import Panel from '../common/Panel';
import { viewSize } from '../../../types/style.global';
import { GlobalStyle } from '../../../types/style';
import { MainViewTypes, InteractionTypes, TooltipTypes } from '../../../types/data';

// Import customized components
import ContextMenu from '../common/ContextMenu';
import Wordle from '../common/Visualization/Wordle';
import GlyphLegend from './GlyphLegend';
import ImpactSummaryTable from './ImpactSummaryTable';
import SVGGroupWrapper from './SVGGroupWrapper';
import { MainViewCache, mainViewCacheKey } from './mainViewCache';

// Seed Math.random() so the D3 force layout is stable.
Math.random = seedrandom('3');

interface MainViewProps {
  viewParam: GlobalStyle.ViewSize;
  panelParam: GlobalStyle.PanelStyle;
  viewName: string;
  historicalRef?: React.RefObject<HTMLDivElement>;
}

const MainView: FC<MainViewProps> = (props) => {

  const { viewParam, panelParam, viewName, historicalRef: externalHistoricalRef } = props;

  const dispatch = useDispatch();
  const {
    getMainViewData,
    restoreMainViewData,
    getMainViewImpactSummaryTableData,
    updateMainViewLoading,
    updateMainViewGraphDivSize,
  } = bindActionCreators(actionCreators, dispatch);

  // Data reducer
  const grantSelection: GrantSelection = useSelector((state: State) => state.dataReducer?.grantSelection) as GrantSelection;
  const mainviewDataDict: MainViewTypes.MainViewDataDict = useSelector((state: State) => state.dataReducer?.mainviewDataDict) as MainViewTypes.MainViewDataDict;
  const  impactSummaryData: MainViewTypes.ImpactSummaryViewData = useSelector((state: State) => state.dataReducer?.mainviewImpactSummaryTableData) as MainViewTypes.ImpactSummaryViewData;

  // UI reducer
  // The canvas is measured shortly after the page opens (0 x 0 before). The graph waits for it: a query result can
  // arrive earlier (e.g. from the cache), and the layout reads the size only once.
  const isCanvasMeasured = useSelector((state: State) => !!state.uiReducer?.svgSize?.width && !!state.uiReducer?.svgSize?.height);
  const contextMenu: TooltipTypes.MainviewContextMenu = useSelector((state: State) => state.uiReducer?.mainviewContextMenu) as TooltipTypes.MainviewContextMenu;
  const fieldLevelRange: InteractionTypes.UIParamFieldLevelRangeDict = useSelector((state: State) => state.uiReducer?.fieldLevelRange) as InteractionTypes.UIParamFieldLevelRangeDict;
  const selectedImpactTypeList: string[] = useSelector((state: State) => state.uiReducer?.impactStatisticsTypeList) as string[];

  // Loading related
  const mainViewLoadingLabel: string = useSelector((state: State) => state.dataReducer?.mainViewLoadingLabel) as string;
  const isMainViewLoading: boolean = useSelector((state: State) => state.dataReducer?.isMainViewLoading) as boolean;

  // Post-process data
  let grantNodeGlyphData: MainViewTypes.GrantNodeGlyphDataUnit[] | undefined;
  let entityTypeGraphData: MainViewTypes.EntityTypeGraphData | undefined;
  let entityFieldGraphData: any | undefined;
  let predictionDataDict: MainViewTypes.PredictionResultDict | undefined;
  if (!_.isEmpty(mainviewDataDict)) {
    grantNodeGlyphData = mainviewDataDict.grantNodeGlyphData;
    entityTypeGraphData = mainviewDataDict.entityTypeGraphData;
    entityFieldGraphData = mainviewDataDict.entityFieldGraphData;
    predictionDataDict = mainviewDataDict.predictionDataDict;
  }

  // Main view cache: data already computed for the same topic levels and grants is shown without calling the backend (see mainViewCache.ts).
  const mainViewCacheRef = useRef(new MainViewCache<MainViewTypes.MainViewDataDict>());
  const latestMainViewKeyRef = useRef<string>('');
  const updateMainView = async () => {
    const key = mainViewCacheKey(fieldLevelRange, grantSelection);
    latestMainViewKeyRef.current = key;
    const cached = mainViewCacheRef.current.get(key);
    if (cached) {
      restoreMainViewData(cached);
      return;
    }
    try {
      // The loading state is managed inside getMainViewData
      // A request replaced by a newer one (other levels / mode) is cached but not shown
      const result = await (getMainViewData as unknown as (...args: any[]) => Promise<MainViewTypes.MainViewDataDict | undefined>)(
        fieldLevelRange, grantSelection, () => latestMainViewKeyRef.current === key);
      if (result && !_.isEmpty(result) && grantSelection.num_grants > 0) {
        mainViewCacheRef.current.set(key, result);
      }
    } catch (error) {
      console.error(error);
      // Only turn off loading on error
      updateMainViewLoading(false);
    }
    // Loading is turned off automatically after data fetching completes
  };
  const updateMainViewImpactSummaryTable = async () => {
    try {
      await getMainViewImpactSummaryTableData(grantSelection);
    } catch (error) {
      console.error(error);
    }
  };
  useEffect(() => {
    updateMainView();
  }, [fieldLevelRange, grantSelection
     ]);
  // The impact summary table depends on the grants only (not on the topic levels)
  useEffect(() => {
    updateMainViewImpactSummaryTable();
  }, [grantSelection]);

  // Define global style
  const mainviewSVGRef = useRef(null as SVGSVGElement| null);
  const mainviewGroupRef = useRef(null as SVGGElement| null);
  const localHistoricalRef = useRef(null as HTMLDivElement| null);

  // Use external historicalRef if provided, otherwise use local
  const historicalRef = externalHistoricalRef || localHistoricalRef;
  // Make the SVG element zoomable and draggable
  const zoomBehaviorRef = useRef<any>(null);
  const [zoomInitialized, setZoomInitialized] = useState(false);

  // Initialize zoom behavior when SVG is available
  useEffect(() => {
    if (mainviewSVGRef.current) {
      const svg = select(mainviewSVGRef.current);

      // Create zoom behavior if it doesn't exist
      if (!zoomBehaviorRef.current) {
        zoomBehaviorRef.current = zoom()
          .scaleExtent([0.5, 10]) // Set the zoom range
          .filter((event) => {
            // Allow zoom on wheel events and drag events, but prevent conflicts with child interactions
            if (event.type === 'wheel') {
              return true;
            }
            if (event.type === 'mousedown') {
              // Allow drag only if clicking directly on SVG or the main group
              const target = event.target as Element;
              return target === mainviewSVGRef.current ||
                     target.id === 'mainview-g' ||
                     target.closest('#mainview-g') === null;
            }
            return false;
          })
          .on('zoom', (event) => {
            // Apply transform to group if it exists
            if (mainviewGroupRef.current && event && event.transform) {
              select(mainviewGroupRef.current).attr('transform', event.transform);
            }
          });
      }

      // Apply zoom behavior to SVG
      svg.call(zoomBehaviorRef.current);
      setZoomInitialized(true);

      // Cleanup function
      return () => {
        if (zoomBehaviorRef.current) {
          svg.on('.zoom', null); // Remove zoom event listeners
        }
      };
    }
  }, [mainviewSVGRef.current]);

  // Apply stored transform when group becomes available
  useEffect(() => {
    if (mainviewGroupRef.current && zoomInitialized && zoomBehaviorRef.current && mainviewSVGRef.current) {
      // Initialize group with identity transform if no transform exists
      const group = select(mainviewGroupRef.current);
      const currentTransform = group.attr('transform');
      if (!currentTransform) {
        group.attr('transform', 'translate(0,0) scale(1)');
      }
    }
  }, [mainviewGroupRef.current, zoomInitialized]);

  // Reset zoom function - can be called when zoom becomes unresponsive
  const resetZoom = useCallback(() => {
    if (mainviewSVGRef.current && mainviewGroupRef.current && zoomBehaviorRef.current) {
      const svg = select(mainviewSVGRef.current);
      const group = select(mainviewGroupRef.current);

      // Reset transform to identity
      const identity = { k: 1, x: 0, y: 0 };
      svg.call(zoomBehaviorRef.current.transform, identity);
      group.attr('transform', `translate(${identity.x},${identity.y}) scale(${identity.k})`);
    }
  }, []);

  // Add keyboard shortcut to reset zoom (optional)
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Reset zoom with Ctrl + 0 or Cmd + 0
      if ((event.ctrlKey || event.metaKey) && event.key === '0') {
        event.preventDefault();
        resetZoom();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [resetZoom]);

  // Add click event to mainview SVG
  const handleClickMainviewSVG = useCallback(() => {
  }, []);

  // Responsive width and height based on user's browser window size
  const mainviewGraphDivRef = useRef<HTMLDivElement>(null);
  const [, setMainviewGraphDivSize] = useState({ width: 0, height: 0 });
  const resizeTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastGraphDivSizeRef = useRef({ width: 0, height: 0 });
  useEffect(() => {
    if (!mainviewGraphDivRef.current) return;

    const handleResize = (entries: ResizeObserverEntry[]) => {
      // Clear any existing timeout
      if (resizeTimeoutRef.current) {
        clearTimeout(resizeTimeoutRef.current);
      }

      // Debounce the resize handling
      resizeTimeoutRef.current = setTimeout(() => {
        if (entries.length === 0) return;

        const entry = entries[0];
        const cr = entry.contentRect;
        const newWidth = cr.width;
        const newHeight = cr.height;

        // Folded panel (body height 0): keep the last real size, skip the re-layout
        if (newWidth < 1 || newHeight < 1) return;

        // Only update if the size actually changed significantly (avoid micro-changes)
        const threshold = 1; // 1px threshold
        const currentSize = lastGraphDivSizeRef.current;

        if (Math.abs(newWidth - currentSize.width) > threshold ||
            Math.abs(newHeight - currentSize.height) > threshold) {

          // Use requestAnimationFrame to batch DOM updates
          lastGraphDivSizeRef.current = { width: newWidth, height: newHeight };
          requestAnimationFrame(() => {
            // Update state
            setMainviewGraphDivSize({ width: newWidth, height: newHeight });

            // Update UI reducer
            updateMainViewGraphDivSize({ width: newWidth, height: newHeight });
          });
        }
      }, 120); // Debounce: one re-layout once the width settles (window resize), not one
               // per animation frame
    };

    // Handle ResizeObserver loop errors
    const ro = new ResizeObserver((entries) => {
      try {
        handleResize(entries);
      } catch (error) {
        // Suppress ResizeObserver loop errors - these are usually benign
        if (error instanceof Error && error.message.includes('ResizeObserver loop')) {
          console.warn('ResizeObserver loop detected, suppressing error');
          return;
        }
        console.error('ResizeObserver error:', error);
      }
    });

    ro.observe(mainviewGraphDivRef.current);

    return () => {
      if (resizeTimeoutRef.current) {
        clearTimeout(resizeTimeoutRef.current);
      }
      ro.disconnect();
    };
  }, []); // Remove dependencies to prevent infinite loop

  const contextMenuElement = <ContextMenu />;

  // Wordle
  let mainviewWordleData: MainViewTypes.TotalWordleData | undefined;
  if (!_.isEmpty(mainviewDataDict)) {
    mainviewWordleData = mainviewDataDict.wordleData;
  }
  const wordleElement = mainviewWordleData ? <Wordle totalWordleData={mainviewWordleData} /> : null;

  return (
    <Panel
      viewTitle={viewName}
      width={viewParam.width}
      height={viewParam.height}
      margin={panelParam.margin}
      padding={panelParam.padding}
      panelHeaderHeight={panelParam.panelHeaderHeight}
      historicalRef={historicalRef}
    >
      <div className="main-view-layout">
        <Spin tip={mainViewLoadingLabel} spinning={isMainViewLoading} size="large">
          <div className="summary-div" style={{
            width: viewSize.mainviewImpactSummary.width,
            margin: viewSize.mainviewImpactSummary.margin
          }}>
            { !_.isEmpty(impactSummaryData) && <ImpactSummaryTable data={impactSummaryData} /> }
          </div>
          <div className="graph-div" style={{
            width: viewSize.mainviewGraphDiv.width,
          }}
            ref={mainviewGraphDivRef}
          >
            <svg className="mainview-svg" ref={mainviewSVGRef}
              style={{ width: '100%', height: '100%' }}
              onClick={() => handleClickMainviewSVG()}
            >
              <g id="mainview-g" ref={mainviewGroupRef}>
                { isCanvasMeasured && (selectedImpactTypeList.length > 0) && !_.isEmpty(mainviewDataDict) && !_.isEmpty(entityTypeGraphData) && grantNodeGlyphData && (grantNodeGlyphData.length > 0) && !_.isEmpty(predictionDataDict) &&
                  <SVGGroupWrapper
                    // Data
                    entityTypeGraphData={entityTypeGraphData}
                    entityFieldGraphData={entityFieldGraphData}
                    grantNodeGlyphData={grantNodeGlyphData}
                    predictionDataDict={predictionDataDict}

                    // UI
                    selectedImpactTypeList={selectedImpactTypeList}
                  />
                }
              </g>
              <defs>
                {/* For citation flow link */}
                <linearGradient id="fadeStroke" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="100%" y2="0">
                  <stop offset="0%" stopColor="#C3D4D5" stopOpacity={0} />
                  <stop offset="25%" stopColor="#C3D4D5" stopOpacity={1} />
                  <stop offset="65%" stopColor="#C3D4D5" stopOpacity={1} />
                  <stop offset="100%" stopColor="#C3D4D5" stopOpacity={0} />
                </linearGradient>
              </defs>
              <defs>
                {/* For grant glyph highlight */}
                <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur in="SourceAlpha" stdDeviation="5"/>
                  <feOffset dx="3" dy="3" result="offsetblur"/>
                  <feFlood floodColor="#333333" floodOpacity="0.1"/>
                  <feComposite in2="offsetblur" operator="in"/>
                  <feMerge>
                    <feMergeNode/>
                    <feMergeNode in="SourceGraphic"/>
                  </feMerge>
                </filter>

                {/* For grant glyph CSS */}
                <radialGradient id="grant-glyph-prediction" cx="50%" cy="50%" r="50%" fx="50%" fy="50%">
                  <stop offset="0%" style={{ stopColor: '#98673D', stopOpacity: 1 }} />
                  <stop offset="100%" style={{ stopColor: '#EBE0D8', stopOpacity: 1 }} />
                </radialGradient>
                <filter id="filter-grant-glyph-prediction" x="-50%" y="-50%" width="200%" height="200%">
                  <feOffset result="offOut" in="SourceAlpha" dx="0" dy="1" />
                  <feGaussianBlur result="blurOut" in="offOut" stdDeviation="6" />
                  <feComponentTransfer>
                    <feFuncA type="linear" slope="0.3" />
                  </feComponentTransfer>
                  <feMerge>
                    <feMergeNode />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                <radialGradient id="RCI-glyph-directImpact-innerCircle" cx="50%" cy="50%" r="50%" fx="50%" fy="50%">
                  <stop offset="0%" style={{ stopColor: '#DDECED', stopOpacity: 1 }} />
                  <stop offset="50%" style={{ stopColor: '#DEECED', stopOpacity: 1 }} />
                  <stop offset="100%" style={{ stopColor: '#E8F1F2', stopOpacity: 1 }} />
                </radialGradient>
                <radialGradient id="RCI-glyph-directImpact" cx="50%" cy="50%" r="50%" fx="50%" fy="50%">
                  <stop offset="0%" style={{ stopColor: '#006178', stopOpacity: 1 }} />
                  <stop offset="50%" style={{ stopColor: '#006178', stopOpacity: 1 }} />
                  <stop offset="100%" style={{ stopColor: '#A3C1C7', stopOpacity: 1 }} />
                </radialGradient>
                <radialGradient id="RCI-glyph-indirectImpact-innerCircle" cx="50%" cy="50%" r="50%" fx="50%" fy="50%">
                  <stop offset="0%" style={{ stopColor: '#DDECED', stopOpacity: 1 }} />
                  <stop offset="50%" style={{ stopColor: '#F4F9F9', stopOpacity: 1 }} />
                  <stop offset="100%" style={{ stopColor: '#F9FAFB', stopOpacity: 1 }} />
                </radialGradient>
                <radialGradient id="RCI-glyph-indirectImpact" cx="50%" cy="50%" r="50%" fx="50%" fy="50%">
                  <stop offset="0%" style={{ stopColor: '#7EB9B7', stopOpacity: 1 }} />
                  <stop offset="50%" style={{ stopColor: '#7EB9B7', stopOpacity: 1 }} />
                  <stop offset="100%" style={{ stopColor: '#DCE2E9', stopOpacity: 1 }} />
                </radialGradient>
                <radialGradient id="RCI-glyph-test" cx="50%" cy="50%" r="50%" fx="50%" fy="50%">
                  <stop offset="0%" style={{ stopColor: 'red', stopOpacity: 0.2 }} />
                  <stop offset="100%" style={{ stopColor: 'blue', stopOpacity: 1 }} />
                </radialGradient>
              </defs>
              <defs>
                <radialGradient id="leaf-node-fill-predict" cx="50%" cy="50%" r="50%" fx="50%" fy="50%">
                  <stop offset="0%" style={{ stopColor: '#AE7BAC', stopOpacity: 1 }} />
                  <stop offset="20%" style={{ stopColor: '#AE7BAC', stopOpacity: 0.9 }} />
                  <stop offset="100%" style={{ stopColor: '#EADCE9', stopOpacity: 0.5 }} />
                </radialGradient>
                <radialGradient id="leaf-node-fill" cx="50%" cy="50%" r="50%" fx="50%" fy="50%">
                  <stop offset="0%" style={{ stopColor: '#006178', stopOpacity: 1 }} />
                  <stop offset="6%" style={{ stopColor: '#006178', stopOpacity: 0.5 }} />
                  <stop offset="100%" style={{ stopColor: '#A3C1C7', stopOpacity: 0.2 }} />
                </radialGradient>
                <radialGradient id="counter-node-fill-predict" cx="50%" cy="50%" r="50%" fx="50%" fy="50%">
                  <stop offset="0%" style={{ stopColor: '#AE7BAC', stopOpacity: 0.5 }} />
                  <stop offset="6%" style={{ stopColor: '#AE7BAC', stopOpacity: 0.4 }} />
                  <stop offset="100%" style={{ stopColor: '#EADCE9', stopOpacity: 0.3 }} />
                </radialGradient>
                <radialGradient id="counter-node-fill" cx="50%" cy="50%" r="50%" fx="50%" fy="50%">
                  <stop offset="0%" style={{ stopColor: '#7EB9B7', stopOpacity: 0.5 }} />
                  <stop offset="6%" style={{ stopColor: '#7EB9B7', stopOpacity: 0.4 }} />
                  <stop offset="100%" style={{ stopColor: '#DCE2E9', stopOpacity: 0.3 }} />
                </radialGradient>
                <filter id="leaf-node-filter" x="0" y="0" width="100%" height="100%">
                  <feGaussianBlur in="SourceGraphic" stdDeviation="5" result="blur" />
                  <feComponentTransfer in="blur" result="blur">
                    <feFuncA type="linear" slope="0.6" />
                  </feComponentTransfer>
                  <feComposite in="SourceGraphic" in2="blur" operator="in" result="composite" />
                </filter>
              </defs>
            </svg>
            {
              (contextMenu.showContextMenu) && (
              <div style={{ position: 'absolute', top: contextMenu.y, left: contextMenu.x }}>
                <div onClick={() => {}}>Option 1</div>
                <div onClick={() => {}}>Option 2</div>
              </div>
                                     )
            }
          </div>
          <div className="interaction-notation-div">
            <div className="interaction-notation-title">Interaction Notation <DownCircleOutlined /></div>
            <div className="interaction-notation-items">
              <div className="interaction-notation-item">Scroll mouse to zoom in / out</div>
              <div className="interaction-notation-item">Drag mouse to pan</div>
              <div className="interaction-notation-item">Zoom in / out / reset zoom by using keyboard shortcut: Ctrl + 0 or Cmd + 0</div>
              <div className="interaction-notation-item">Click on a grant node to highlight the grant node and its impact field nodes. Click again to <span style={{ fontStyle: 'italic' }}>clear up</span> the highlight</div>
              <div className="interaction-notation-item">Click on a impact field node to highlight the impact field node and its citation flow. Click again to <span style={{ fontStyle: 'italic' }}>clear up</span> the highlight</div>
            </div>
          </div>
          <GlyphLegend />
          <div className="wordle-div">
            {wordleElement}
          </div>
          <div className="context-menu">
            {contextMenuElement}
          </div>
        </Spin>
      </div>
    </Panel>
  );
};

export default MainView;
