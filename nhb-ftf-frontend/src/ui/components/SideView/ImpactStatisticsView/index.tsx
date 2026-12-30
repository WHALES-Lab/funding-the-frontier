import { GrantSelection } from '../../../../types/grantSelection';
import { FunctionComponent as FC, useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { bindActionCreators } from 'redux';
import { actionCreators, State } from '../../../../state';
import './index.scss';

import Panel from '../../common/Panel';
import MeanBarChart from '../../common/Visualization/MeanBarChart';

import { impactStatisticsViewStyle, themeColor } from '../../../../types/style.global';
import { GlobalStyle } from '../../../../types/style';
import { ImpactViewTypes } from '../../../../types/data';
import { ImpactType, ImpactStatisticsEntityType, CitationFlowType } from '../../../../types/data.global';

import { Spin, Checkbox, ConfigProvider, Button, Tooltip } from 'antd';
import type { CheckboxProps } from 'antd';
import { QuestionCircleOutlined } from '@ant-design/icons';

interface ImpactStatisticsViewProps {
  viewParam: GlobalStyle.ViewSize;
  panelParam: GlobalStyle.PanelStyle;
  viewName: string;
}

const ImpactStatisticsView: FC<ImpactStatisticsViewProps> = (props) => {
  const { viewParam, panelParam, viewName } = props;

  const dispatch = useDispatch();
  const {
    // Backend action creators
    getImpactStatViewData,

    // UI action creators
    cleanMainviewGraph,
    updateImpactStatisticsTypeList,
    setShowEntityTypeLevelGraph,
    updateImpactStatisticsViewLoading,

    // Clear all state variables when click confirm button
    updateCitationFlowType,
    updateImpactType,
    setShowEntityFieldLevelGraph,
    updateIsInitializeBubbleTreemapFinished,
    updateIsOptimizedBubbleTreemapFinished,
    updateIsEntityTypeGraphFinished,
    updateSelectedImpactEntityField,
    onClickGrantFieldNode,
    onClickImpactFieldNode,
    updateHighlightedGrantFieldID,
    isShowLeafNode,
    isShowPredictionFlow,
    isShowHistoricalFlow,
    isShowHistoricalGraph,
    isShowPredictionGraph,

    updateEntityTypeLayoutData,
    updateLeafNodeSizeScale,
    updateLeafNodeInitialPositionList,
    updateBubbleTreemapGeometryGroup,
    updateWordlePosition,
    updateWordleEntity,
    isShowWordle,
    updatePredictionSearchResult,
    updateLeafNodePositionList,
    updateEntityFieldGraph_InputData,
    updateGrantFieldNodePosition,
    updateNodePositionList,
  } = bindActionCreators(actionCreators, dispatch);

  // Data reducer
  const grantSelection: GrantSelection = useSelector((state: State) => state.dataReducer?.grantSelection) as GrantSelection;
  const numOfPaperData: ImpactViewTypes.MeanBarChartDataUnit | null = useSelector((state: State) => state.dataReducer?.impactStatViewNumOfPaperData) as ImpactViewTypes.MeanBarChartDataUnit | null;
  const numOfHitPaperData: ImpactViewTypes.MeanBarChartDataUnit | null = useSelector((state: State) => state.dataReducer?.impactStatViewNumOfHitPaperData) as ImpactViewTypes.MeanBarChartDataUnit | null;
  const numOfDisruptivePaperData: ImpactViewTypes.MeanBarChartDataUnit | null = useSelector((state: State) => state.dataReducer?.impactStatViewNumOfDisruptivePaperData) as ImpactViewTypes.MeanBarChartDataUnit | null;
  const numOfPatentData: ImpactViewTypes.MeanBarChartDataUnit | null = useSelector((state: State) => state.dataReducer?.impactStatViewNumOfPatentData) as ImpactViewTypes.MeanBarChartDataUnit | null;
  const numOfClinicalTrialData: ImpactViewTypes.MeanBarChartDataUnit | null = useSelector((state: State) => state.dataReducer?.impactStatViewNumOfClinicalTrialData) as ImpactViewTypes.MeanBarChartDataUnit | null;
  const numOfCitingPatentData: ImpactViewTypes.MeanBarChartDataUnit | null = useSelector((state: State) => state.dataReducer?.impactStatViewNumOfCitingPatentData) as ImpactViewTypes.MeanBarChartDataUnit | null;
  const numOfCitingClinicalTrialData: ImpactViewTypes.MeanBarChartDataUnit | null = useSelector((state: State) => state.dataReducer?.impactStatViewNumOfCitingClinicalTrialData) as ImpactViewTypes.MeanBarChartDataUnit | null;
  const numOfCitingPolicyData: ImpactViewTypes.MeanBarChartDataUnit | null = useSelector((state: State) => state.dataReducer?.impactStatViewNumOfCitingPolicyData) as ImpactViewTypes.MeanBarChartDataUnit | null;
  const numOfCitingNewsfeedData: ImpactViewTypes.MeanBarChartDataUnit | null = useSelector((state: State) => state.dataReducer?.impactStatViewNumOfCitingNewsfeedData) as ImpactViewTypes.MeanBarChartDataUnit | null;

  // UI reducer
  const impactType: string = useSelector((state: State) => state.uiReducer?.impactType) as string;
  const isImpactStatisticsViewLoading: boolean = useSelector((state: State) => state.dataReducer?.isImpactStatisticsViewLoading) as boolean;
  // Added this line: get impactStatisticsTypeList from the Redux store
  const impactStatisticsTypeList: string[] = useSelector((state: State) => state.uiReducer?.impactStatisticsTypeList) as string[];

  // State variables
  const [isDirectImpactDisplay, setDirectImpactDisplay] = useState('none');
  const [isIndirectImpactDisplay, setIndirectImpactDisplay] = useState('block');

  // Keep the local state, but keep it in sync with Redux
  const [selectedEntityTypeList, updateSelectedEntityTypeList] = useState<string[]>(impactStatisticsTypeList);

  /** Fetch the Impact Type View means whenever grantSelection changes (results go to the data reducer). */
  const updateImpactStatView = async () => {
    updateImpactStatisticsViewLoading(true);
    try {
      await getImpactStatViewData(grantSelection);
    } catch (error) {
      console.error(error);
    } finally {
      updateImpactStatisticsViewLoading(false);
    }
  };

  // Call backend to update Impact Statistics View (upper right view)
  useEffect(() => {
    updateImpactStatView();
  }, [dispatch, grantSelection]);

  // Update UI (no backend call)
  useEffect(() => {
    if (impactType === ImpactType.DIRECT_IMPACT) {
      setDirectImpactDisplay('block');
      setIndirectImpactDisplay('none');
    }
    else {
      setDirectImpactDisplay('none');
      setIndirectImpactDisplay('block');
    }
  }, [impactType]);

  // New: sync the value in the Redux store to the local state
  useEffect(() => {
    updateSelectedEntityTypeList(impactStatisticsTypeList);
  }, [impactStatisticsTypeList]);

  // Handle selecting entity type: update store - the selected impact type data, to update main view (center view)
  const onConfirmSelectedEntityTypeClick = () => {
    updateImpactStatisticsTypeList(selectedEntityTypeList);
    setShowEntityTypeLevelGraph(true);

    // UI reducer
    cleanMainviewGraph(false);

    updateImpactType(impactType);

    // Clear UI reducer: mainview graph
    setShowEntityFieldLevelGraph(false);
    updateIsEntityTypeGraphFinished(false);
    isShowHistoricalGraph(true);
    isShowPredictionGraph(false);
    updateHighlightedGrantFieldID('all');
    isShowLeafNode(true);
    updateIsInitializeBubbleTreemapFinished(false);
    updateIsOptimizedBubbleTreemapFinished(false);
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
      impactType: impactType,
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

    // Copy end
  };

  // Event handlers: record selected impact type
  // Direct impact
  const onScientificImpactPaperChange: CheckboxProps['onChange'] = (e) => {
    if (e.target.checked) {
      // Check whether NUM_PAPER is already included; if not, add it
      if (!selectedEntityTypeList.includes(ImpactStatisticsEntityType.NUM_PAPER)) {
        const updatedList = [...selectedEntityTypeList, ImpactStatisticsEntityType.NUM_PAPER];
        updateSelectedEntityTypeList(updatedList);
      }
    } else {
      // Check whether NUM_PAPER is included; if so, remove it
      if (selectedEntityTypeList.includes(ImpactStatisticsEntityType.NUM_PAPER)) {
        const updatedList = selectedEntityTypeList.filter(type => type !== ImpactStatisticsEntityType.NUM_PAPER);
        updateSelectedEntityTypeList(updatedList);
      }
    }
  };
  const onMarketplaceImpactChange: CheckboxProps['onChange'] = (e) => {
    if (e.target.checked) {
      // Check whether NUM_PAPER is already included; if not, add it
      if (!selectedEntityTypeList.includes(ImpactStatisticsEntityType.NUM_PATENT)) {
        const updatedList = [...selectedEntityTypeList, ImpactStatisticsEntityType.NUM_PATENT];
        updateSelectedEntityTypeList(updatedList);
      }
    } else {
      // Check whether NUM_PAPER is included; if so, remove it
      if (selectedEntityTypeList.includes(ImpactStatisticsEntityType.NUM_PATENT)) {
        const updatedList = selectedEntityTypeList.filter(type => type !== ImpactStatisticsEntityType.NUM_PATENT);
        updateSelectedEntityTypeList(updatedList);
      }
    }
  };
  const onMedicineImpactChange: CheckboxProps['onChange'] = (e) => {
    if (e.target.checked) {
      // Check whether NUM_PAPER is already included; if not, add it
      if (!selectedEntityTypeList.includes(ImpactStatisticsEntityType.NUM_CLINICAL_TRIAL)) {
        const updatedList = [...selectedEntityTypeList, ImpactStatisticsEntityType.NUM_CLINICAL_TRIAL];
        updateSelectedEntityTypeList(updatedList);
      }
    } else {
      // Check whether NUM_PAPER is included; if so, remove it
      if (selectedEntityTypeList.includes(ImpactStatisticsEntityType.NUM_CLINICAL_TRIAL)) {
        const updatedList = selectedEntityTypeList.filter(type => type !== ImpactStatisticsEntityType.NUM_CLINICAL_TRIAL);
        updateSelectedEntityTypeList(updatedList);
      }
    }
  };
  // Indirect impact
  const onIndirectMarketplaceImpactChange: CheckboxProps['onChange'] = (e) => {
    if (e.target.checked) {
      // Check whether NUM_PAPER is already included; if not, add it
      if (!selectedEntityTypeList.includes(ImpactStatisticsEntityType.NUM_CITING_PATENT)) {
        const updatedList = [...selectedEntityTypeList, ImpactStatisticsEntityType.NUM_CITING_PATENT];
        updateSelectedEntityTypeList(updatedList);
      }
    } else {
      // Check whether NUM_PAPER is included; if so, remove it
      if (selectedEntityTypeList.includes(ImpactStatisticsEntityType.NUM_CITING_PATENT)) {
        const updatedList = selectedEntityTypeList.filter(type => type !== ImpactStatisticsEntityType.NUM_CITING_PATENT);
        updateSelectedEntityTypeList(updatedList);
      }
    }
  };
  const onIndirectMedicineImpactChange: CheckboxProps['onChange'] = (e) => {
    if (e.target.checked) {
      // Check whether NUM_PAPER is already included; if not, add it
      if (!selectedEntityTypeList.includes(ImpactStatisticsEntityType.NUM_CITING_CLINICAL_TRIAL)) {
        const updatedList = [...selectedEntityTypeList, ImpactStatisticsEntityType.NUM_CITING_CLINICAL_TRIAL];
        updateSelectedEntityTypeList(updatedList);
      }
    } else {
      // Check whether NUM_PAPER is included; if so, remove it
      if (selectedEntityTypeList.includes(ImpactStatisticsEntityType.NUM_CITING_CLINICAL_TRIAL)) {
        const updatedList = selectedEntityTypeList.filter(type => type !== ImpactStatisticsEntityType.NUM_CITING_CLINICAL_TRIAL);
        updateSelectedEntityTypeList(updatedList);
      }
    }
  };
  const onIndirectPolicyImpactChange: CheckboxProps['onChange'] = (e) => {
    if (e.target.checked) {
      // Check whether NUM_PAPER is already included; if not, add it
      if (!selectedEntityTypeList.includes(ImpactStatisticsEntityType.NUM_CITING_POLICY)) {
        const updatedList = [...selectedEntityTypeList, ImpactStatisticsEntityType.NUM_CITING_POLICY];
        updateSelectedEntityTypeList(updatedList);
      }
    } else {
      // Check whether NUM_PAPER is included; if so, remove it
      if (selectedEntityTypeList.includes(ImpactStatisticsEntityType.NUM_CITING_POLICY)) {
        const updatedList = selectedEntityTypeList.filter(type => type !== ImpactStatisticsEntityType.NUM_CITING_POLICY);
        updateSelectedEntityTypeList(updatedList);
      }
    }
  };
  const onIndirectNewsfeedImpactChange: CheckboxProps['onChange'] = (e) => {
    if (e.target.checked) {
      // Check whether NUM_PAPER is already included; if not, add it
      if (!selectedEntityTypeList.includes(ImpactStatisticsEntityType.NUM_CITING_NEWSFEED)) {
        const updatedList = [...selectedEntityTypeList, ImpactStatisticsEntityType.NUM_CITING_NEWSFEED];
        updateSelectedEntityTypeList(updatedList);
      }
    } else {
      // Check whether NUM_PAPER is included; if so, remove it
      if (selectedEntityTypeList.includes(ImpactStatisticsEntityType.NUM_CITING_NEWSFEED)) {
        const updatedList = selectedEntityTypeList.filter(type => type !== ImpactStatisticsEntityType.NUM_CITING_NEWSFEED);
        updateSelectedEntityTypeList(updatedList);
      }
    }
  };

  // Visualization
  const areaChartHeight = impactStatisticsViewStyle.areaChart.height;
  const areaChartColor = [themeColor.defaultMode.barChartBarColor, themeColor.defaultMode.barChartBarHighlight];

  const areaChartParentDivRef = useRef<HTMLDivElement>(null);
  const [areaChartParentDivSize, setAreaChartParentDivSize] = useState({ width: 0, height: 0 });
  const [areaChartWidth, setAreaChartWidth] = useState(0);
  const resizeTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  useEffect(() => {
    if (!areaChartParentDivRef.current) return;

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

        // Only update if the size actually changed significantly (avoid micro-changes)
        const threshold = 1; // 1px threshold
        const currentSize = areaChartParentDivSize;

        if (Math.abs(newWidth - currentSize.width) > threshold ||
            Math.abs(newHeight - currentSize.height) > threshold) {

          // Use requestAnimationFrame to batch DOM updates
          requestAnimationFrame(() => {
            setAreaChartParentDivSize({ width: newWidth, height: newHeight });
            setAreaChartWidth(Math.max(0, cr.width));
          });
        }
      }, 16); // ~60fps throttling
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

    ro.observe(areaChartParentDivRef.current);

    return () => {
      if (resizeTimeoutRef.current) {
        clearTimeout(resizeTimeoutRef.current);
      }
      ro.disconnect();
    };
  }, [areaChartParentDivSize.width, areaChartParentDivSize.height]);

  const metricNameElement = (metricName: string, metricNameTooltip: string) => <>
    <span style={{ marginRight: '4px' }}>{metricName}</span>
    <Tooltip title={metricNameTooltip}>
      <QuestionCircleOutlined style={{ fill: 'grey' }}/>
    </Tooltip>
  </>;

  return (
    <div className="impact-statistics-view-layout-container"> {/* Add a new outer container for positioning */}
      <Panel
        viewTitle={viewName}
        width={viewParam.width}
        height={viewParam.height}
        margin={panelParam.margin}
        padding={panelParam.padding}
        panelHeaderHeight={panelParam.panelHeaderHeight}
    >
        <ConfigProvider
          theme={{
          token:{
            colorPrimary: '#7F5539',
          },
          components: {
            Checkbox: {

            }
          }
        }}
      >
          <div className="impact-statistics-view" ref={areaChartParentDivRef}>
            <div className="impact-statistics-comfirm">
              <Button
                type="primary"
                shape="round"
                onClick={onConfirmSelectedEntityTypeClick}
                aria-label="Apply selected impact types"
            >
                Apply
              </Button>
            </div>
            <Spin tip="Loading" spinning={isImpactStatisticsViewLoading} size="large">
              <div className="direct-impact-subview" style={{ display: isDirectImpactDisplay }}>
                <div className="chart-unit-div-container">
                  <div className="scientific-impact-paper-title">
                    <Checkbox onChange={onScientificImpactPaperChange}>
                      {metricNameElement('Scientific Impact', 'Metric: num_paper')}
                      {/* Scientific impact (num_paper) */}
                    </Checkbox>
                  </div>
                  <div className="scientific-impact-paper-chart" style={{ width: areaChartWidth, height: areaChartHeight }}>
                    <MeanBarChart
                      data={numOfPaperData}
                      width={areaChartWidth}
                      height={areaChartHeight}
                      color={areaChartColor}
                      drawLabel={true}
                    />
                  </div>
                </div>
                <div className="chart-unit-div-container">
                  <div className="marketplace-impact-title">
                    <Checkbox onChange={onMarketplaceImpactChange}>
                      {metricNameElement('Marketplace Impact', 'Metric: num_patent')}
                      {/* Marketplace impact (num_patent) */}
                    </Checkbox>
                  </div>
                  <MeanBarChart
                    data={numOfPatentData}
                    width={areaChartWidth}
                    height={areaChartHeight}
                    color={areaChartColor}
                    drawLabel={true}
                />
                </div>
                <div className="chart-unit-div-container">
                  <div className="medicine-impact-title">
                    <Checkbox onChange={onMedicineImpactChange}>
                      {metricNameElement('Clinical Impact', 'Metric: num_clinical_trial')}
                      {/* Clinical impact (num_clinical_trial) */}
                    </Checkbox>
                  </div>
                  <MeanBarChart
                    data={numOfClinicalTrialData}
                    width={areaChartWidth}
                    height={areaChartHeight}
                    color={areaChartColor}
                    drawLabel={true}
                />
                </div>
                <div className="chart-unit-div-container">
                  <div className="scientific-impact-hit-paper-title">
                    <span className="ant-checkbox-label">
                      {metricNameElement('Scientific Impact (Hit)', 'Metric: num_hit_paper')}
                      {/* Scientific impact (num_hit_paper) */}
                    </span>
                  </div>
                  <MeanBarChart
                    data={numOfHitPaperData}
                    width={areaChartWidth}
                    height={areaChartHeight}
                    color={areaChartColor}
                    drawLabel={true}
                  />
                </div>
                <div className="chart-unit-div-container">
                  <div className="scientific-impact-distruptive-paper-title">
                    <span className="ant-checkbox-label">
                      {metricNameElement('Scientific Impact (Disruptive)', 'Metric: num_disruptive_paper')}
                      {/* Scientific impact (num_disruptive_paper) */}
                    </span>
                  </div>
                  <MeanBarChart
                    data={numOfDisruptivePaperData}
                    width={areaChartWidth}
                    height={areaChartHeight}
                    color={areaChartColor}
                    drawLabel={true}
                />
                </div>
              </div>
              <div className="indirect-impact-subview" style={{ display: isIndirectImpactDisplay }}>
                <div className="chart-unit-div-container">
                  <div className="indirect-marketplace-impact-title">
                    <Checkbox onChange={onIndirectMarketplaceImpactChange} checked={selectedEntityTypeList.includes('patent')}>
                      {metricNameElement('Marketplace Impact', 'Metric: num_citing_patent')}
                    </Checkbox>
                  </div>
                  <MeanBarChart
                    data={numOfCitingPatentData}
                    width={areaChartWidth}
                    height={areaChartHeight}
                    color={areaChartColor}
                    drawLabel={true}
                />
                </div>
                <div className="chart-unit-div-container">
                  <div className="indirect-medicine-impact-title">
                    <Checkbox onChange={onIndirectMedicineImpactChange} checked={selectedEntityTypeList.includes('clinical_trial')}>
                      {metricNameElement('Clinical Impact', 'Metric: num_citing_clinical_trial')}
                      {/* Clinical impact (num_citing_clinical_trial) */}
                    </Checkbox>
                  </div>
                  <MeanBarChart
                    data={numOfCitingClinicalTrialData}
                    width={areaChartWidth}
                    height={areaChartHeight}
                    color={areaChartColor}
                    drawLabel={true}
                />
                </div>
                <div className="chart-unit-div-container">
                  <div className="indirect-policy-impact-title">
                    <Checkbox onChange={onIndirectPolicyImpactChange} checked={selectedEntityTypeList.includes('policy')}>
                      {metricNameElement('Policy Impact', 'Metric: num_citing_policy')}
                      {/* Policy impact (num_citing_policy) */}
                    </Checkbox>
                  </div>
                  <MeanBarChart
                    data={numOfCitingPolicyData}
                    width={areaChartWidth}
                    height={areaChartHeight}
                    color={areaChartColor}
                    drawLabel={true}
                />
                </div>
                <div className="chart-unit-div-container">
                  <div className="indirect-newsfeed-impact-title">
                    <Checkbox onChange={onIndirectNewsfeedImpactChange} checked={selectedEntityTypeList.includes('newsfeed')}>
                      {metricNameElement('Media Impact', 'Metric: num_citing_newsfeed')}
                      {/* Media impact (num_citing_newsfeed) */}
                    </Checkbox>
                  </div>
                  <MeanBarChart
                    data={numOfCitingNewsfeedData}
                    width={areaChartWidth}
                    height={areaChartHeight}
                    color={areaChartColor}
                    drawLabel={true}
                />
                </div>
              </div>
            </Spin>
          </div>
        </ConfigProvider>
      </Panel>
    </div>
  );
};

export default ImpactStatisticsView;
