import { EMPTY_GRANT_SELECTION } from '../../../../types/grantSelection';
import React, { FunctionComponent as FC, useState, useRef, useEffect, useLayoutEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux'; // To call action creators
import { bindActionCreators } from 'redux';
import { State, actionCreators } from '../../../../state';
import _ from 'lodash';
import './index.scss';
import TopicLevelPicker from './TopicLevelPicker';
import { resetMainViewLayout } from '../../MainView/switchTopicLevel';
import { InteractionTypes } from '../../../../types/data';

import { ImpactType, CitationFlowType } from '../../../../types/data.global';

import {
  CaretDownOutlined,
  CaretUpOutlined,
  SettingOutlined,
  SearchOutlined,
  BarChartOutlined,
  AreaChartOutlined,
  TableOutlined,
  UsergroupAddOutlined,
  DeploymentUnitOutlined,
} from '@ant-design/icons';
import { Select, ConfigProvider, Slider, Popover, Tooltip } from 'antd';

const { Option } = Select;

interface PanelProps {
  viewTitle: string;
  width: string | number;
  height: string | number;
  margin: number;
  padding: number;
  panelHeaderHeight: number;
  children: React.ReactNode; // 👈️ Added type for children
  historicalRef?: React.RefObject<HTMLDivElement>;
}

const Panel: FC<PanelProps> = (props) => {

  const { viewTitle, width, height, margin, padding, historicalRef } = props;

  const dispatch = useDispatch();
  const {
    updateCitationFlowType,
    updateImpactType,
    updateImpactStatisticsTypeList,
    updateTopKCitationFlow,
    updateBundlingStrength,
    setShowEntityFieldLevelGraph,
    setShowEntityTypeLevelGraph,
    updateIsInitializeBubbleTreemapFinished,
    updateIsOptimizedBubbleTreemapFinished,
    updateIsEntityTypeGraphFinished,
    cleanMainviewGraph,
    updateSelectedImpactEntityField,
    onClickGrantFieldNode,
    onClickImpactFieldNode,
    updateHighlightedGrantFieldID,
    isShowLeafNode,
    isShowPredictionFlow,
    isShowHistoricalFlow,
    isShowHistoricalGraph,
    isShowPredictionGraph,
    setQueryViewFolded, // Added this action creator

    updateEntityTypeLayoutData,
    updateLeafNodeSizeScale,
    updateLeafNodeInitialPositionList,
    updateBubbleTreemapGeometryGroup,
    updateWordlePosition,
    updateWordleEntity,
    isShowWordle,
    updatePredictionSearchResult,
    updatePredictionGrants4PIView,
    updateLeafNodePositionList,
    updateEntityFieldGraph_InputData,
    updateGrantFieldNodePosition,
    updateNodePositionList,
  } = bindActionCreators(actionCreators, dispatch);

  const isQueryViewFolded: boolean = useSelector((state: State) => state.uiReducer?.isQueryViewFolded) as boolean;
  const currentImpactType: string = useSelector((state: State) => state.uiReducer?.impactType) as string;
  const citationFlowType: string = useSelector((state: State) => state.uiReducer?.citationFlowType) as string;
  const fieldLevelRange: InteractionTypes.UIParamFieldLevelRangeDict = useSelector((state: State) => state.uiReducer?.fieldLevelRange) as InteractionTypes.UIParamFieldLevelRangeDict;
  const fieldLevelRangeByMode: { [mode: string]: InteractionTypes.UIParamFieldLevelRangeDict } = useSelector((state: State) => state.uiReducer?.fieldLevelRangeByMode) as { [mode: string]: InteractionTypes.UIParamFieldLevelRangeDict };
  const allActions = bindActionCreators(actionCreators, dispatch) as unknown as { [name: string]: (...args: any[]) => any }; // For resetMainViewLayout
  const topKCitationFlow: number = useSelector((state: State) => state.uiReducer?.topKCitationFlow) as number;
  const bundlingStrength: number = useSelector((state: State) => state.uiReducer?.bundlingStrength) as number;

  // Local slider value while dragging; committed to Redux on release
  const [localTopKFlow, setLocalTopKFlow] = useState<number>(topKCitationFlow ?? 10);
  useEffect(() => { setLocalTopKFlow(topKCitationFlow ?? 10); }, [topKCitationFlow]);

  // Responsive header
  // The title always stays on one line. When the header is too narrow for title
  // + controls, the controls collapse into a ⚙ popover (isCompact). The width at
  // which we collapsed is remembered so we only expand again once there is
  // clearly enough room (hysteresis, avoids flicker while resizing).
  const headerRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [isCompact, setIsCompact] = useState(false);
  const [isTitleTruncated, setIsTitleTruncated] = useState(false);
  const collapseWidthRef = useRef<number>(0);
  const hasControls = viewTitle === 'Impact Type View' || viewTitle === 'Impact Landscape View';

  const evaluateHeader = () => {
    const header = headerRef.current;
    const title = titleRef.current;
    if (!header || !title) return;
    const headerWidth = header.clientWidth;
    const truncated = title.scrollWidth > title.clientWidth + 1;
    if (hasControls && !isCompact) {
      const overflowing = header.scrollWidth > headerWidth + 1;
      if (truncated || overflowing) {
        collapseWidthRef.current = headerWidth;
        setIsCompact(true);
        return;
      }
    } else if (hasControls && isCompact && headerWidth > collapseWidthRef.current + 24) {
      setIsCompact(false);
      return;
    }
    setIsTitleTruncated(truncated);
  };

  // Keep a ref to the latest evaluateHeader so the single ResizeObserver below
  // always sees current state (isCompact) without being re-created per render.
  const evaluateHeaderRef = useRef(evaluateHeader);
  evaluateHeaderRef.current = evaluateHeader;

  useLayoutEffect(() => {
    evaluateHeader();
  });

  useEffect(() => {
    if (!headerRef.current) return;
    let frame = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => evaluateHeaderRef.current());
    });
    ro.observe(headerRef.current);
    return () => { cancelAnimationFrame(frame); ro.disconnect(); };
  }, []);

  // Query View's fold state lives in Redux; the other views keep it locally.
  const LOCALLY_FOLDABLE_VIEWS = ['Grant View', 'PI View', 'Impact Landscape View', 'Impact Type View', 'Impact Entity View'];
  const [isLocallyFolded, setIsLocallyFolded] = useState<boolean>(false);
  const isFoldable = viewTitle === 'Query View' || LOCALLY_FOLDABLE_VIEWS.includes(viewTitle);
  const isFolded = viewTitle === 'Query View' ? isQueryViewFolded : (isFoldable && isLocallyFolded);

  const toggleFold = () => {
    if (viewTitle === 'Query View') {
      // On manual click, update the Redux state instead of local state
      setQueryViewFolded(!isQueryViewFolded);
    } else {
      setIsLocallyFolded(!isLocallyFolded);
    }
  };

  // JSX elements
  // Icon
  let iconElement: JSX.Element = <></>;
  switch (viewTitle) {
    case 'Query View':
      iconElement = <SearchOutlined />;
      break;
    case 'Grant View':
      iconElement = <BarChartOutlined />;
      break;
    case 'PI View':
      iconElement = <UsergroupAddOutlined/>;
      break;
    case 'Impact Landscape View':
      iconElement = <DeploymentUnitOutlined />; // One grant, several impact dimensions
      break;
    case 'Impact Type View':
      iconElement = <AreaChartOutlined />;
      break;
    case 'Impact Entity View':
      iconElement = <TableOutlined />;
      break;
    default:
      break;
  }
  // Slider & switch
  const handleChangeCitationFlowTypeDropdown = (value: string) => {
    // The new mode may use other topic levels (each mode keeps its own): its main view data then changes (restored from
    // the main view cache, or re-computed), so the current layout must be cleared first (see switchTopicLevel.ts)
    const newModeFieldLevelRange = fieldLevelRangeByMode?.[value];
    if (newModeFieldLevelRange && !_.isEqual(newModeFieldLevelRange, fieldLevelRange)) {
      resetMainViewLayout(allActions, value, currentImpactType);
    }
    updateCitationFlowType(value);

    // Every mode switch starts from "nothing selected": clear the clicked impact topic (prediction) and the
    // predicted grants sent to the PI view (the PI view then shows the historical statistics and list)
    updatePredictionSearchResult({
      entity: '',
      fieldIDList: [],
    });
    updatePredictionGrants4PIView(EMPTY_GRANT_SELECTION, EMPTY_GRANT_SELECTION);

    // Update CSS in leaf node
    isShowLeafNode(true);

    updateSelectedImpactEntityField({});

    // Clear the selected citation flow and the highlighted node
    onClickGrantFieldNode({
      grantFieldID: '',
      grantFieldName: '',
      impactType: currentImpactType,
    });
    // Clear highlighted impact field node
    onClickImpactFieldNode({
      impactType: '',
      impactEntity: '',
      impactFieldID: '',
    });
    updateHighlightedGrantFieldID('all');

    if (value === CitationFlowType.HISTORICAL) {
      isShowPredictionFlow(false); // Draw the flow starting from the impact entity field
      isShowHistoricalFlow(true); // Draw the flow starting from grant_field. The flow is essentially the same; only the highlighted flow differs

      isShowPredictionGraph(false);
      isShowHistoricalGraph(true);
    } else if (value === CitationFlowType.PREDICTION) {
      isShowPredictionFlow(true);
      isShowHistoricalFlow(false);

      isShowPredictionGraph(true);
      isShowHistoricalGraph(false);
    }
  };
  const handleChangeImpactTypeDropdown = (value: string) => {
    // Clear everything then start over again

    // Clear checkbox selection
    updateImpactStatisticsTypeList([]); // Clear all impact types
    updateImpactType(value);

    // Clear UI reducer: mainview graph
    setShowEntityTypeLevelGraph(false);
    setShowEntityFieldLevelGraph(false);
    updateIsEntityTypeGraphFinished(false);
    isShowHistoricalGraph(true);
    isShowPredictionGraph(false);
    updateHighlightedGrantFieldID('all');
    isShowLeafNode(true);
    updateIsInitializeBubbleTreemapFinished(false);
    updateIsOptimizedBubbleTreemapFinished(false);
    cleanMainviewGraph(true);
    isShowWordle(false);
    isShowPredictionFlow(false);
    isShowHistoricalFlow(false);
    updateCitationFlowType(CitationFlowType.HISTORICAL);

    // Clear data reducer: all data stored in redux about mainview calc should be cleared
    updateEntityTypeLayoutData([]);
    updateLeafNodeSizeScale(0, '');
    // Store leaf node positions to state - for drawing edges
    updateLeafNodeInitialPositionList({
      leafNodePositionList: [],
      bubbleTreemapEntityTypeCenterXYList: [],
    });
    updateBubbleTreemapGeometryGroup([]);
    updateWordlePosition({
      left: 0,
      top: 0,
    });
    updateWordleEntity({
      entity: '',
      fieldID: '',
    });
    updateSelectedImpactEntityField({});
    updatePredictionSearchResult({
      entity: '',
      fieldIDList: [],
    });
    // Clear the selected citation flow and the highlighted node
    onClickGrantFieldNode({
      grantFieldID: '',
      grantFieldName: '',
      impactType: value,
    });
    // Clear highlighted impact field node
    onClickImpactFieldNode({
      impactType: '',
      impactEntity: '',
      impactFieldID: '',
    });

    // Component: OptimizedBubbleTreemap
    updateLeafNodePositionList({
      leafNodePositionList: [],
      bubbleTreemapEntityTypeCenterXYList: [],
    });
    updateEntityFieldGraph_InputData([]);

    // Component: GrantTypeNode
    updateGrantFieldNodePosition({
      grantNodePositionList: [],
      isDrawGrantTypeNodeFinished: false,
    });

    // Component: EntityFieldLevelCitationFlow
    updateNodePositionList([]);
  };
  const handleCitationFlowSliderChange = (value: number) => {
    updateTopKCitationFlow(value);
  };
  // Controls. They are controlled by Redux so that the inline copy and the
  // copy inside the compact ⚙ popover always show the same value.
  const citationFlowTypeDropdownMenu: JSX.Element = (
    <Select
      value={citationFlowType}
      className="panel-select"
      popupMatchSelectWidth={false}
      onChange={handleChangeCitationFlowTypeDropdown}
      size="small"
      aria-label="Citation flow type"
    >
      <Option value={CitationFlowType.HISTORICAL}>{CitationFlowType.HISTORICAL}</Option>
      <Option value={CitationFlowType.PREDICTION}>{CitationFlowType.PREDICTION}</Option>
    </Select>
  );

  const impactTypeDropdownMenu: JSX.Element = (
    <Select
      value={currentImpactType}
      className="panel-select"
      popupMatchSelectWidth={false}
      onChange={handleChangeImpactTypeDropdown}
      size="small"
      aria-label="Impact type"
    >
      <Option value={ImpactType.DIRECT_IMPACT}>Direct Outcome</Option>
      <Option value={ImpactType.INDIRECT_IMPACT_FOLDED}>Broader Impact</Option>
    </Select>
  );

  const topKFlowSlider: JSX.Element = (
    <div className="slider-div">
      <span className="slider-label">Top k flow</span>
      <Slider
        className="panel-slider"
        min={1} max={30}
        value={localTopKFlow}
        onChange={(v: number) => setLocalTopKFlow(v)}
        onAfterChange={handleCitationFlowSliderChange}
        aria-label="Top k flow"
      />
      <span className="slider-value">{localTopKFlow}</span>
    </div>
  );

  // Bundling strength of the citation flows (see MainView/util/hierarchicalEdgeBundling.ts)
  const bundlingSlider: JSX.Element = (
    <div className="slider-div">
      <span className="slider-label">Bundling</span>
      <Slider
        className="panel-slider"
        min={0} max={1} step={0.05}
        value={bundlingStrength}
        onChange={(v: number) => updateBundlingStrength(v)}
        aria-label="Bundling strength"
      />
      <span className="slider-value">{bundlingStrength.toFixed(2)}</span>
    </div>
  );

  let controls: JSX.Element | null = null;
  if (viewTitle === 'Impact Type View') {
    controls = <div className="dropdown-menu">{impactTypeDropdownMenu}</div>;
  } else if (viewTitle === 'Impact Landscape View') {
    controls = <>
      <div className="dropdown-menu"><TopicLevelPicker /></div>
      <div className="dropdown-menu">{citationFlowTypeDropdownMenu}</div>
      <div className="dropdown-menu">{topKFlowSlider}</div>
      <div className="dropdown-menu">{bundlingSlider}</div>
    </>;
  }

  // Style - use the Redux state directly
  const style: React.CSSProperties = {
    width: `calc(${width} - ${margin * 2}px)`,
    height: isFolded ? 'var(--panel-header-h)' : `calc(${height} - ${margin * 2}px)`,
    margin: margin,
    padding: padding,
  };
  let bodyHeight = `calc(${height} - ${margin * 2}px - var(--panel-header-h))`;
  if (isFolded) {
    bodyHeight = '0px';
  } else if (viewTitle === 'Query View') {
    // Query View sizes to its content so the whole form is always visible;
    // PI View (flex: fill) below absorbs the remaining column height.
    style.height = 'auto';
    bodyHeight = 'auto';
  }

  const themeConfig = {
    token: { colorPrimary: '#7F5539' },
    components: { Form: { labelFontSize: 15, itemMarginBottom: 2 } },
  };

  return (
    <div className={isFolded ? 'panel is-folded' : 'panel'} style={style}>
      <div className="panel-header" ref={headerRef}>
        <div className="left-align">
          <span className="panel-icon" aria-hidden="true">{iconElement}</span>
          <Tooltip title={isTitleTruncated ? viewTitle : null} placement="bottomLeft">
            <h2 className="panel-title" ref={titleRef}>{viewTitle}</h2>
          </Tooltip>
        </div>

        {controls &&
          <ConfigProvider theme={themeConfig}>
            {!isCompact &&
              <div className="right-align" ref={viewTitle === 'Impact Landscape View' ? historicalRef : undefined}>
                {controls}
              </div>
            }
            {isCompact &&
              <div className="right-align compact" ref={viewTitle === 'Impact Landscape View' ? historicalRef : undefined}>
                <Popover
                  trigger="click"
                  placement="bottomRight"
                  overlayClassName="panel-controls-popover"
                  content={<ConfigProvider theme={themeConfig}><div className="panel-controls-popover-body">{controls}</div></ConfigProvider>}
                >
                  <Tooltip title="View settings" placement="bottom">
                    <button type="button" className="panel-icon-button" aria-label={`${viewTitle} settings`}>
                      <SettingOutlined />
                    </button>
                  </Tooltip>
                </Popover>
              </div>
            }
          </ConfigProvider>
        }

        {/* Fold toggle always sits at the far right, after any controls */}
        {isFoldable &&
          <button
            type="button"
            className="panel-icon-button"
            onClick={toggleFold}
            aria-label={isFolded ? `Expand ${viewTitle}` : `Collapse ${viewTitle}`}
            aria-expanded={!isFolded}
          >
            {isFolded
              ? <CaretDownOutlined style={{ color: 'var(--panel-icon-color)' }} />
              : <CaretUpOutlined style={{ color: 'var(--panel-icon-color)' }} />}
          </button>
        }
      </div>
      <div className="panel-body" style={{ height: bodyHeight, overflow: isFolded ? 'hidden' : undefined }}>{props.children}</div>
    </div>
  );
};

export default Panel;
