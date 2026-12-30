import { EMPTY_GRANT_SELECTION, GrantSelection } from '../../../../types/grantSelection';
import { FunctionComponent as FC, useRef, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { bindActionCreators } from 'redux';
import { actionCreators, State } from '../../../../state';
import { GrantViewTypes } from '../../../../types/data';
import './index.scss';
import { Spin, ConfigProvider, Form, Button } from 'antd';

import Panel from '../../common/Panel';
import { themeColor, grantViewStyle } from '../../../../types/style.global';
import { CitationFlowType, ImpactType } from '../../../../types/data.global';
import { GlobalStyle } from '../../../../types/style';
import BarChart from '../../common/Visualization/BarChart';
import Scatterplot from '../../common/Visualization/Scatterplot';
import ChartUnit from '../ImpactEntityView/ChartUnit';

interface GrantViewProps {
  viewParam: GlobalStyle.ViewSize;
  panelParam: GlobalStyle.PanelStyle;
  viewName: string;
}

const GrantView: FC<GrantViewProps> = (props) => {
  const { viewParam, panelParam, viewName } = props;

  const dispatch = useDispatch();
  const {
    getGrantViewData,
    getGrantSelectionUsingGrantField,
    updateGrantViewLoading,
  } = bindActionCreators(actionCreators, dispatch);

  const {
    // Clear all state variables when click confirm button
    clearMainViewData,
    updateCitationFlowType,
    updateImpactType,
    updateImpactStatisticsTypeList,
    setShowEntityFieldLevelGraph,
    setShowEntityTypeLevelGraph,
    updateIsInitializeBubbleTreemapFinished,
    updateIsOptimizedBubbleTreemapFinished,
    updateIsEntityTypeGraphFinished,
    cleanMainviewGraph,
    clearCheckboxSelection,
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
    updatePredictionGrants4PIView,
    updateLeafNodePositionList,
    updateEntityFieldGraph_InputData,
    updateGrantFieldNodePosition,
    updateNodePositionList,
  } = bindActionCreators(actionCreators, dispatch);

  // Data reducer
  const grantSelection: GrantSelection = useSelector((state: State) => state.dataReducer?.grantSelection) as GrantSelection;
  const grantViewScatterplotSelection: GrantSelection = useSelector((state: State) => state.dataReducer?.grantViewScatterplotSelection) as GrantSelection;
  const grantViewFunderBarChartData: GrantViewTypes.BarChartDataUnit[] = useSelector((state: State) => state.dataReducer?.grantViewFunderBarChartData) as GrantViewTypes.BarChartDataUnit[];
  const grantViewFieldBarChartData: GrantViewTypes.BarChartDataUnit[] = useSelector((state: State) => state.dataReducer?.grantViewFieldBarChartData) as GrantViewTypes.BarChartDataUnit[];
  const grantViewScatterplotData: GrantViewTypes.ScatterplotDataUnit[] = useSelector((state: State) => state.dataReducer?.grantViewScatterChartData) as GrantViewTypes.ScatterplotDataUnit[];
  const selectedGrantTopicList: GrantViewTypes.SelectedGrantTopicUnit[] = useSelector((state: State) => state.dataReducer?.selectedGrantTopicList) as GrantViewTypes.SelectedGrantTopicUnit[];
  const isGrantViewLoading: boolean = useSelector((state: State) => state.dataReducer?.isGrantViewLoading) as boolean;

  // UI reducer
  const impactType: string = useSelector((state: State) => state.uiReducer?.impactType) as string;

  const [isGrantFieldDisplay] = useState('none');
  const [isGrantTopicDisplay] = useState('block');
  const [isGrantFieldLoading, setIsGrantFieldLoading] = useState(false);
  const [isFunderTemporalVisible, setIsFunderTemporalVisible] = useState(false);
  const [isGrantTemporalVisible, setIsGrantTemporalVisible] = useState(false);

  /** Fetch the Grant View data whenever grantSelection changes (results go to the data reducer). */
  const updateGrantView = async () => {
    updateGrantViewLoading(true);
    setIsGrantFieldLoading(true);
    try {
      await getGrantViewData(grantSelection);
    } catch (error) {
      console.error(error);
    } finally {
      updateGrantViewLoading(false);
      setIsGrantFieldLoading(false);
    }
  };

  useEffect(() => {
    updateGrantView();
  }, [grantViewScatterplotSelection]);

  // HandleConfirmButton: call backend to update all views
  const onConfirmSelectedGrantTopicListClick = () => {
    const grantFieldCodeList: number[] = selectedGrantTopicList.map(item => item.grantFieldCode);

    // Create a Promise to make sure step 1 finishes first
    Promise.resolve()
    .then(() => {

      // Newly added for this handleConfirmButton(): clean mainview data
      // No need to add this for the other two cases: <Panel> > `handleChangeImpactTypeDropdown()`, top-right view > confirm button -- because nothing needs to be recomputed in the backend
      clearMainViewData();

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

      // Clear checkbox selection
      updateImpactStatisticsTypeList(['patent', 'clinical_trial', 'policy']); // Set to initial state in store
      updateImpactType(ImpactType.INDIRECT_IMPACT_FOLDED); // Set to initial state in store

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
      updatePredictionGrants4PIView(EMPTY_GRANT_SELECTION, EMPTY_GRANT_SELECTION);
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

      // Clear all selection of checkbox
      clearCheckboxSelection(true);
      // Copy end
    })
    .then(() => {
      // Call the backend API to update all views
      // Call backend API to update all views
      const updateAllViews = async () => {
        try {
          await getGrantSelectionUsingGrantField(grantFieldCodeList, grantViewScatterplotSelection);
        } catch (error) {
          console.error(error);
        } finally {
          // Set cleanMainviewGraph to false, to enable default mainview graph
          cleanMainviewGraph(false);
        }
      };
      updateAllViews();
    })
    .catch((error) => {
      console.error('Error in handleConfirmButton:', error);
    });
  };

  const toggleFunderBarOrTempView = () => {
    setIsFunderTemporalVisible(!isFunderTemporalVisible);
  };
  const toggleGrantBarOrTempView = () => {
    setIsGrantTemporalVisible(!isGrantTemporalVisible);
  };

  // Visualization
  // Responsive visualization size
  const scatterplotParentDivRef = useRef<HTMLDivElement>(null);
  const [scatterplotParentDivSize, setScatterplotParentDivSize] = useState({ width: 0, height: 0 });
  const [scatterplotWidth, setScatterplotWidth] = useState(0);
  const [scatterplotHeight, setScatterplotHeight] = useState(0);
  const resizeTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  useEffect(() => {
    if (!scatterplotParentDivRef.current) return;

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
        const currentSize = scatterplotParentDivSize;

        if (Math.abs(newWidth - currentSize.width) > threshold ||
            Math.abs(newHeight - currentSize.height) > threshold) {

          // Use requestAnimationFrame to batch DOM updates
          requestAnimationFrame(() => {
            setScatterplotParentDivSize({ width: newWidth, height: newHeight });
            setScatterplotWidth(Math.max(0, newWidth));
            setScatterplotHeight(Math.max(0, newHeight));

            setBarChartWidth(Math.max(0, newWidth));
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

    ro.observe(scatterplotParentDivRef.current);

    return () => {
      if (resizeTimeoutRef.current) {
        clearTimeout(resizeTimeoutRef.current);
      }
      ro.disconnect();
    };
  }, [scatterplotParentDivSize.width, scatterplotParentDivSize.height]);

  // BarChart
  const [barChartWidth, setBarChartWidth] = useState(0);
  const barChartHeight = grantViewStyle.barChart.height;
  const barChartWithLabelHeight = grantViewStyle.barChart.height + grantViewStyle.barChart.labelMarginBottom;
  let funderBarChart: JSX.Element = <></>;
  let grantBarChart: JSX.Element = <></>;
  funderBarChart = <BarChart width={barChartWidth} height={barChartHeight} heightWithLabel={barChartWithLabelHeight} chartTitle="Funder | subinstitution" data={grantViewFunderBarChartData} />;
  grantBarChart = <BarChart width={barChartWidth} height={barChartHeight} heightWithLabel={barChartWithLabelHeight} chartTitle="Grant" data={grantViewFieldBarChartData} />;

  // Tab: Sub-Institution
  const subinstitutionElement: JSX.Element = (
    <div className="grant-field-tab">
      <div className="search-part">
        <Form
          size="middle"
          labelAlign="left"
          layout="horizontal"
          style={{ maxWidth: 300 }}
        >
        </Form>
      </div>
      <ChartUnit title="Funder | subinstitution" isTemporalVisible={isFunderTemporalVisible} toggleTemporalView={toggleFunderBarOrTempView} chart={funderBarChart} />

      <ChartUnit title="Grant Field" isTemporalVisible={isGrantTemporalVisible} toggleTemporalView={toggleGrantBarOrTempView} chart={grantBarChart} />
    </div>
  );

  return (
    <div className="grant-view-layout-container"> {/* Add a new outer container for positioning */}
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
              colorPrimary: themeColor.defaultMode.colorPrimary,
            },
            components: {
              Form: {
                labelFontSize: 15,
                itemMarginBottom: 2,
              },
              Radio: {

              }
            }
          }}
        >
          <div className="grant-view">
            <div className="grant-view-confirm">
              <Button
                type="primary"
                shape="round"
                onClick={onConfirmSelectedGrantTopicListClick}
                aria-label="Filter by selected grant topics"
                >
                Filter
              </Button>
            </div>
            <div className="grant-view-radio">
            </div>

            {/* Tab: Grant Field */}
            <div className="grant-topic-subview" style={{ display: isGrantTopicDisplay, width: '100%', height: '100%' }} ref={scatterplotParentDivRef}>
              <Spin tip="Loading" spinning={isGrantViewLoading} size="large">
                <div className="grant-topic-silder">
                </div>
                <div className="grant-topic-scatterplot">
                  {(scatterplotWidth > 0) &&
                  <Scatterplot
                    width={scatterplotWidth}
                    height={scatterplotHeight}
                    chartTitle="Grant Topic"
                    data={grantViewScatterplotData}
                      />
                    }
                </div>
              </Spin>
            </div>

            {/* Tab: Sub-Institution */}
            <div className="grant-field-subview" style={{ display: isGrantFieldDisplay }}>
              <Spin tip="Loading" spinning={isGrantFieldLoading} size="large">
                {subinstitutionElement}
              </Spin>
            </div>
          </div>
        </ConfigProvider>
      </Panel>
    </div>
  );
};

export default GrantView;
