import { GrantSelection } from '../../../../types/grantSelection';
import React, { FunctionComponent as FC, useEffect, useState, useRef, useMemo, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { bindActionCreators } from 'redux';
import { actionCreators, State } from '../../../../state';
import './index.scss';
import type { RadioChangeEvent } from 'antd';
import { Spin, Radio, ConfigProvider, Select, Pagination, Tooltip, Form } from 'antd';
import { QuestionCircleOutlined, CaretLeftFilled } from '@ant-design/icons';
import _ from 'lodash';

import Panel from '../../common/Panel';
import { viewSize, themeColor, piViewStyle } from '../../../../types/style.global';
import { GlobalStyle } from '../../../../types/style';

import DonutAndRadarChart from '../../common/Visualization/DonutAndRadarChart';
import SubTitle from '../../common/SubTitle';
import { PIViewTypes, GrantViewTypes, ImpactViewTypes, MainViewTypes } from '../../../../types/data';
import BarChart from '../../common/Visualization/BarChart';
import AreaChart from '../../common/Visualization/AreaChart';
import PICard from '../../common/Visualization/PICard';

import { CitationFlowType, PICardSortMetric } from '../../../../types/data.global';
import { getPIViewPredictedUniversityListAPI } from '../../../../router/api';

// PI card list: number of PIs per page (sorted / filtered / paginated in the backend)
const PI_CARD_PAGE_SIZE = 50;

interface PIViewProps {
  viewParam: GlobalStyle.ViewSize;
  panelParam: GlobalStyle.PanelStyle;
  viewName: string;
}

interface SelectOptionFormat {
  value: string;
  label: string;
}

// Size of the Gender / Career Age donut + radar charts, as a share of their column
// (below 1 leaves white space between the two charts)
const DONUT_RADAR_SIZE_RATIO = 0.88;

const PIView: FC<PIViewProps> = (props) => {
  const { viewParam, panelParam, viewName } = props;

  const dispatch = useDispatch();
  const {
    getPIViewData,
    getPIViewCardListData,
    getPIViewPredictedCardListData,
    updatePIViewLoading,
  } = bindActionCreators(actionCreators, dispatch);

  // Data reducer
  const grantSelection: GrantSelection = useSelector((state: State) => state.dataReducer?.grantSelection) as GrantSelection;
  const predictedSelection: GrantSelection = useSelector((state: State) => state.dataReducer?.predictedSelection) as GrantSelection;
  const predictedSelectionGlobal: GrantSelection = useSelector((state: State) => state.dataReducer?.predictedSelectionGlobal) as GrantSelection;
  const piViewGenderDonutChartDataOuter: PIViewTypes.DonutChartDataUnit[] = useSelector((state: State) => state.dataReducer?.piViewGenderDonutChartDataOuter) as PIViewTypes.DonutChartDataUnit[];
  const piViewGenderDonutChartDataInner: PIViewTypes.DonutChartDataUnit[] = useSelector((state: State) => state.dataReducer?.piViewGenderDonutChartDataInner) as PIViewTypes.DonutChartDataUnit[];
  const piViewGenderRadarChartData: PIViewTypes.RadarChartEntity[] = useSelector((state: State) => state.dataReducer?.piViewGenderRadarChartData) as PIViewTypes.RadarChartEntity[];
  const piViewCareerAgeDonutChartDataOuter: PIViewTypes.DonutChartDataUnit[] = useSelector((state: State) => state.dataReducer?.piViewCareerAgeDonutChartDataOuter) as PIViewTypes.DonutChartDataUnit[];
  const piViewCareerAgeDonutChartDataInner: PIViewTypes.DonutChartDataUnit[] = useSelector((state: State) => state.dataReducer?.piViewCareerAgeDonutChartDataInner) as PIViewTypes.DonutChartDataUnit[];
  const piViewCareerAgeRadarChartData: PIViewTypes.RadarChartEntity[] = useSelector((state: State) => state.dataReducer?.piViewCareerAgeRadarChartData) as PIViewTypes.RadarChartEntity[];
  const piViewUniversityBarChartData: GrantViewTypes.BarChartDataUnit[] = useSelector((state: State) => state.dataReducer?.piViewUniversityBarChartData) as GrantViewTypes.BarChartDataUnit[];
  const piViewSciFieldBarChartData: GrantViewTypes.BarChartDataUnit[] = useSelector((state: State) => state.dataReducer?.piViewSciFieldBarChartData) as GrantViewTypes.BarChartDataUnit[];
  const piViewHIndexAreaChartData: ImpactViewTypes.AreaChartDataUnit[] = useSelector((state: State) => state.dataReducer?.piViewHIndexAreaChartData) as ImpactViewTypes.AreaChartDataUnit[];
  const piViewProductivityAreaChartData: ImpactViewTypes.AreaChartDataUnit[] = useSelector((state: State) => state.dataReducer?.piViewProductivityAreaChartData) as ImpactViewTypes.AreaChartDataUnit[];
  const piViewCardListData: PIViewTypes.PIStatisticsUnit[] = useSelector((state: State) => state.dataReducer?.piViewCardListData) as PIViewTypes.PIStatisticsUnit[];
  const piViewPredictedCardListData: PIViewTypes.PIStatisticsUnit[] = useSelector((state: State) => state.dataReducer?.piViewPredictedCardListData) as PIViewTypes.PIStatisticsUnit[];
  const piViewCardListTotal: number = useSelector((state: State) => state.dataReducer?.piViewCardListTotal) as number;
  const piViewPredictedCardListTotal: number = useSelector((state: State) => state.dataReducer?.piViewPredictedCardListTotal) as number;
  const isPIViewLoading: boolean = useSelector((state: State) => state.dataReducer?.isPIViewLoading) as boolean;
  const citationFlowType: string = useSelector((state: State) => state.uiReducer?.citationFlowType) as string;
  const predictionSearchResult: MainViewTypes.PredictionSearchResult = useSelector((state: State) => state.dataReducer?.predictionSearchResult) as MainViewTypes.PredictionSearchResult;

  // State variables
  const [radioValue, setRadioValue] = useState('Statistics');
  const [isPIStatisticsDisplay, setPIStatisticsDisplay] = useState('block');
  const [isPIListDisplay, setPIListDisplay] = useState('none');
  const [selectedResearcherID, setSelectedResearcherID] = useState<string>('');
  const [, setBoxShadowStyle] = useState<string>('');
  // PI card list: sort / filter / page are all applied in the backend
  const [rankByField, setRankByField] = useState<PICardSortMetric>(PICardSortMetric.PRODUCTIVITY);
  const [rankOrder, setRankOrder] = useState<string>('descending');

  // Manage concurrent async calls so Spin stays on until all finish
  const pendingPIRequestsRef = useRef(0);
  const startLoading = () => {
    if (pendingPIRequestsRef.current === 0) {
      updatePIViewLoading(true);
    }
    pendingPIRequestsRef.current += 1;
  };
  const endLoading = () => {
    pendingPIRequestsRef.current = Math.max(0, pendingPIRequestsRef.current - 1);
    if (pendingPIRequestsRef.current === 0) {
      updatePIViewLoading(false);
    }
  };

  // Grants summarized by the PI view: the selected grants, or the predicted grants of the clicked impact topic in prediction mode.
  const isPredictionTopicSelected = citationFlowType === CitationFlowType.PREDICTION && predictionSearchResult.fieldIDList.length > 0;
  const statisticsSelection = isPredictionTopicSelected ? predictedSelection : grantSelection;
  // The predicted grants of the clicked topic are still being selected: wait, keep the loading state
  const isPredictionPending = isPredictionTopicSelected && !!predictedSelection.isPending;

  // Only the latest statistics request may update the store
  const statisticsRequestIDRef = useRef(0);
  /** Fetch the PI View statistics for the given grants (results go to the data reducer). */
  const updatePIView = async (grants: GrantSelection) => {
    const requestID = ++statisticsRequestIDRef.current;
    startLoading();
    try {
      await (getPIViewData as unknown as (...args: any[]) => Promise<void>)(grants, () => requestID === statisticsRequestIDRef.current);
    } catch (error) {
      console.error(error);
    } finally {
      endLoading();
    }
  };
  useEffect(() => {
    if (statisticsSelection.isPending) return;
    updatePIView(statisticsSelection);
  }, [dispatch, statisticsSelection]);

  // PI card lists are sorted, filtered and paginated in the backend.
  const isPredictionListShown = isPredictionTopicSelected;
  const shownSelection = isPredictionListShown ? predictedSelectionGlobal : grantSelection;

  // University filter: reset to "all" whenever the shown list changes (new grants, switching list or mode)
  const [universityState, setUniversityState] = useState<{ list: GrantSelection, mode: string, value: string }>({ list: shownSelection, mode: citationFlowType, value: 'all' });
  const selectedUniversity = universityState.list === shownSelection && universityState.mode === citationFlowType ? universityState.value : 'all';
  const historicalUniversity = isPredictionListShown ? 'all' : selectedUniversity;
  const predictedUniversity = isPredictionListShown ? selectedUniversity : 'all';

  // Page number: back to page 1 whenever the grants, the sort, the university filter or the mode changes
  const pageKey = (list: GrantSelection, university: string) => ({ list, university, rankByField, rankOrder, citationFlowType });
  type PageState = ReturnType<typeof pageKey> & { page: number }
  const samePageKey = (a: PageState, b: ReturnType<typeof pageKey>) =>
    a.list === b.list && a.university === b.university && a.rankByField === b.rankByField && a.rankOrder === b.rankOrder && a.citationFlowType === b.citationFlowType;
  const [historicalPageState, setHistoricalPageState] = useState<PageState>({ ...pageKey(grantSelection, historicalUniversity), page: 1 });
  const [predictedPageState, setPredictedPageState] = useState<PageState>({ ...pageKey(predictedSelectionGlobal, predictedUniversity), page: 1 });
  const historicalPage = samePageKey(historicalPageState, pageKey(grantSelection, historicalUniversity)) ? historicalPageState.page : 1;
  const predictedPage = samePageKey(predictedPageState, pageKey(predictedSelectionGlobal, predictedUniversity)) ? predictedPageState.page : 1;

  // Only the latest request of each list may update the store
  const historicalRequestIDRef = useRef(0);
  const predictedRequestIDRef = useRef(0);

  const fetchCardList = async (request: () => Promise<void>) => {
    startLoading();
    try {
      await request();
    } catch (error) {
      console.error(error);
    } finally {
      endLoading();
    }
  };

  useEffect(() => {
    const requestID = ++historicalRequestIDRef.current;
    fetchCardList(() => (getPIViewCardListData as unknown as (...args: any[]) => Promise<void>)(
      grantSelection,
      { selected_university: historicalUniversity, selected_sort_metric: rankByField, selected_sort_order: rankOrder, page_num: historicalPage, page_size: PI_CARD_PAGE_SIZE },
      () => requestID === historicalRequestIDRef.current,
    ));
  }, [grantSelection, historicalUniversity, rankByField, rankOrder, historicalPage]);

  useEffect(() => {
    const requestID = ++predictedRequestIDRef.current;
    if (predictedSelectionGlobal.isPending) return;
    fetchCardList(() => (getPIViewPredictedCardListData as unknown as (...args: any[]) => Promise<void>)(
      predictedSelectionGlobal,
      grantSelection,
      { selected_university: predictedUniversity, selected_sort_metric: rankByField, selected_sort_order: rankOrder, page_num: predictedPage, page_size: PI_CARD_PAGE_SIZE },
      () => requestID === predictedRequestIDRef.current,
    ));
  }, [predictedSelectionGlobal, grantSelection, predictedUniversity, rankByField, rankOrder, predictedPage]);

  // University options of the prediction list: all organizations of its PIs (whole dataset)
  const [predictedUniversityList, setPredictedUniversityList] = useState<{ name: string, count: number }[]>([]);
  const predictedUniversityRequestIDRef = useRef(0);
  useEffect(() => {
    const requestID = ++predictedUniversityRequestIDRef.current;
    if (predictedSelectionGlobal.num_grants === 0) {
      setPredictedUniversityList([]);
      return;
    }
    getPIViewPredictedUniversityListAPI(predictedSelectionGlobal)
      .then((list) => { if (requestID === predictedUniversityRequestIDRef.current) setPredictedUniversityList(list); })
      .catch((error) => console.error(error));
  }, [predictedSelectionGlobal]);

  // Selecting a PI card (not implemented): filter the grants by the PI name in the backend, then update the main view
  //    and the two right views

  // Mode line at the top of the statistics and list pages: same value as the Impact Landscape View dropdown,
  // brown for Historical Facts, purple for Investment Recommendation
  const isPredictionMode = citationFlowType === CitationFlowType.PREDICTION;
  const modeColor: string = isPredictionMode ? themeColor.defaultMode.piCardColorNotSubInstituion : themeColor.defaultMode.piCardColorSubInstituion;
  // Details are folded into a hover tooltip (question mark), as in the Impact Type View
  const modeNote: string = isPredictionMode && !isPredictionTopicSelected
    ? `Click an impact topic to see the prediction; currently showing ${CitationFlowType.HISTORICAL}.` : '';
  const modeHeader = (tooltip?: React.ReactNode) => (
    <div className="pi-view-mode-header">
      <span className="pi-view-mode-title" style={{ color: modeColor }}>* {citationFlowType}</span>
      {tooltip && (
        <Tooltip title={tooltip}>
          <QuestionCircleOutlined className="pi-view-mode-help" />
        </Tooltip>
      )}
    </div>
  );
  // Empty results after clicking an impact topic
  const statisticsEmptyHint: string = !isPredictionTopicSelected || isPredictionPending || predictedSelection.num_grants > 0 ? '' :
    predictedSelectionGlobal.num_grants === 0
      ? 'No 2021 grant has a predicted score ≥ 0.8 for this impact topic.'
      : 'None of the selected grants has a predicted score ≥ 0.8 for this impact topic (predictions cover 2021 grants only). The PI list shows the PIs of the whole dataset.';
  const listEmptyHint: string = isPredictionTopicSelected && !isPredictionPending && predictedSelectionGlobal.num_grants === 0
    ? 'No 2021 grant in the whole dataset has a predicted score ≥ 0.8 for this impact topic.' : '';

  // Prediction statistics: what the charts summarize (tooltip of the statistics page)
  const predictionStatisticsExplanation: string =
    'Statistics of the PIs of the grants in the current selection that are predicted (2021 grants, score ≥ 0.8) to impact the selected topic.';

  // Prediction list: how the two kinds of PIs are counted (tooltip of the list page)
  const predictionListExplanation = (
    <div>
      PIs of 2021 grants predicted (score ≥ 0.8) to impact the selected topic, across the whole dataset.{' '}
      <i>Funded</i>: already funded within your current selection (e.g., the sub-institution selected in the Query / Grant View).{' '}
      <i>Not yet funded</i> (<CaretLeftFilled /> after the name): not funded within your current selection,
      i.e. a potential new PI for this topic.
    </div>
  );

  // PI card list shown: one page from the backend (no frontend sorting / filtering)
  const selectedPICardListData: PIViewTypes.PIStatisticsUnit[] = isPredictionListShown ? piViewPredictedCardListData : piViewCardListData;
  const shownCardListTotal: number = isPredictionListShown ? piViewPredictedCardListTotal : piViewCardListTotal;
  const shownPage: number = isPredictionListShown ? predictedPage : historicalPage;

  // Event handlers
  const onRadioChange = useCallback(({ target: { value } }: RadioChangeEvent) => {
    setRadioValue(value);
    if (value === 'Statistics') {
      setPIStatisticsDisplay('block');
      setPIListDisplay('none');
    }
    else if (value === 'PI List') {
      setPIStatisticsDisplay('none');
      setPIListDisplay('block');
    }
  }, []);
  const handleSelectChange = useCallback((value: string) => {
    setRankByField(value as PICardSortMetric);
  }, []);
  const handleSelectOrderChange = useCallback((value: string) => {
    setRankOrder(value);
  }, []);

  const handleSelectUniversityChange = useCallback((value: string) => {
    setUniversityState({ list: shownSelection, mode: citationFlowType, value: value });
  }, [shownSelection, citationFlowType]);

  const handlePageChange = useCallback((page: number) => {
    if (isPredictionListShown) {
      setPredictedPageState({ ...pageKey(predictedSelectionGlobal, predictedUniversity), page });
    } else {
      setHistoricalPageState({ ...pageKey(grantSelection, historicalUniversity), page });
    }
    // Back to the top of the list
    if (cardListContainerRef.current) {
      cardListContainerRef.current.scrollTop = 0;
    }
  }, [isPredictionListShown, predictedSelectionGlobal, predictedUniversity, grantSelection, historicalUniversity, rankByField, rankOrder, citationFlowType]);

  // Filter `option.label` match the user type `input`
  const handleSelectUniversityfilterOption = useCallback((input: string, option?: { label: string; value: string }) =>
    (option?.label ?? '').toLowerCase().includes(input.toLowerCase()), []);

  const handleOnClickPICard = useCallback((event: React.MouseEvent<HTMLDivElement, MouseEvent>) => {
    const id: string = event.currentTarget.id;
    const dataList: string[] = id.split('-');
    const researcherID: string = dataList[1];

    // Highlight this card
    if (researcherID !== selectedResearcherID) { // Select
      const bosShadow = '0 4px 10px 0 ';
      setBoxShadowStyle(bosShadow + themeColor.defaultMode.selectionColor.highlight);
      setSelectedResearcherID(researcherID);
    } else { // Deselect: mainview fetches the default full data
      // Deselect: mainview fetches the researcher ID list from before the card was selected
      setBoxShadowStyle('');
      setSelectedResearcherID('');
    }
  }, [selectedResearcherID, themeColor.defaultMode.selectionColor.highlight]);

  const piViewRef = useRef<HTMLDivElement>(null);
  const radarAndDonutChartParentDivRef = useRef<HTMLDivElement>(null);
  const [radarAndDonutChartParentDivSize, setRadarAndDonutChartParentDivSize] = useState({ width: 0, height: 0 });
  const [radarChartDiameter, setRadarChartDiameter] = useState(0);
  const [donutChartDiameter, setDonutChartDiameter] = useState(0);
  const [barAndAreaChartWidth, setBarAndAreaChartWidth] = useState(0);
  const resizeTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  useEffect(() => {
    if (!radarAndDonutChartParentDivRef.current) return;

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
        const newWidth = cr.width * 0.95;
        const newHeight = cr.height * 0.95;

        // Only update if the size actually changed significantly (avoid micro-changes)
        const threshold = 1; // 1px threshold
        const currentSize = radarAndDonutChartParentDivSize;

        if (Math.abs(newWidth - currentSize.width) > threshold ||
            Math.abs(newHeight - currentSize.height) > threshold) {

          // Use requestAnimationFrame to batch DOM updates
          requestAnimationFrame(() => {
            setRadarAndDonutChartParentDivSize({ width: newWidth, height: newHeight });
            const minDiameter = Math.min(newWidth, newHeight) * DONUT_RADAR_SIZE_RATIO;
            setRadarChartDiameter(minDiameter * (0.24/0.35));
            setDonutChartDiameter(minDiameter);
            setBarAndAreaChartWidth(Math.max(0, cr.width * 2));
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

    ro.observe(radarAndDonutChartParentDivRef.current);

    return () => {
      if (resizeTimeoutRef.current) {
        clearTimeout(resizeTimeoutRef.current);
      }
      ro.disconnect();
    };
  }, [radarAndDonutChartParentDivSize.width, radarAndDonutChartParentDivSize.height]);

  useEffect(() => {
    if (!radarAndDonutChartParentDivRef.current) return;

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
        const newWidth = cr.width * 0.95;
        const newHeight = cr.height * 0.95;

        // Only update if the size actually changed significantly (avoid micro-changes)
        const threshold = 1; // 1px threshold
        const currentSize = radarAndDonutChartParentDivSize;

        if (Math.abs(newWidth - currentSize.width) > threshold ||
            Math.abs(newHeight - currentSize.height) > threshold) {

          // Use requestAnimationFrame to batch DOM updates
          requestAnimationFrame(() => {
            setRadarAndDonutChartParentDivSize({ width: newWidth, height: newHeight });
            const minDiameter = Math.min(newWidth, newHeight) * DONUT_RADAR_SIZE_RATIO;
            setRadarChartDiameter(minDiameter * (0.24/0.35));
            setDonutChartDiameter(minDiameter);
            setBarAndAreaChartWidth(Math.max(0, cr.width * 2));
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

    ro.observe(radarAndDonutChartParentDivRef.current);

    return () => {
      if (resizeTimeoutRef.current) {
        clearTimeout(resizeTimeoutRef.current);
      }
      ro.disconnect();
    };
  }, [radarAndDonutChartParentDivSize.width, radarAndDonutChartParentDivSize.height]);

  // PI card list
  const cardListContainerRef = useRef<HTMLDivElement>(null);
  const [, setCardListWidth] = useState(0);
  useEffect(() => {
    if (cardListContainerRef.current) {
      const width = cardListContainerRef.current.clientWidth;
      setCardListWidth(width * 0.95);
    }
  }, [cardListContainerRef]);

  const colorMapGender = piViewStyle.colorMapGender as Record<string, string>;
  const colorMapCareerAge = piViewStyle.colorMapCareerAge as Record<string, string>;

  // BarChart
  const barChartHeight = piViewStyle.barChart.height;
  let universityBarChart: JSX.Element = <></>;
  let sciFieldBarChart: JSX.Element = <></>;
  universityBarChart = <BarChart width={barAndAreaChartWidth} height={barChartHeight} heightWithLabel={piViewStyle.barChart.height + piViewStyle.barChart.labelHeight + piViewStyle.barChart.legendMarginBottom} chartTitle="University" data={piViewUniversityBarChartData} />;
  sciFieldBarChart = <BarChart width={barAndAreaChartWidth} height={barChartHeight} heightWithLabel={piViewStyle.barChart.height + piViewStyle.barChart.labelMarginBottom} chartTitle="Science_field" data={piViewSciFieldBarChartData} />;

  // AreaChart
  const areaChartHeight = piViewStyle.areaChart.height;
  const areaChartColor = [themeColor.defaultMode.barChartBarColor];

  // Convert the University bar chart data into Option data for the select box in the PI card list
  const historicalUniversityOptionData: SelectOptionFormat[] = useMemo(() => [
    { value: 'all', label: 'All Universities' },
    ...piViewUniversityBarChartData.map(item => {
      // Get the key name (property name) of the current object, assuming each object has only one key
      const key = Object.keys(item)[0];
      // Create a new object based on the key name
      return {
        value: key,
        label: key,
      };
    })
  ], [piViewUniversityBarChartData]);
  // Prediction list: all organizations of its PIs (whole dataset), with their number of PIs
  const predictedUniversityOptionData: SelectOptionFormat[] = useMemo(() => [
    { value: 'all', label: 'All Universities' },
    ...predictedUniversityList.map(item => ({ value: item.name, label: `${item.name} (${item.count})` })),
  ], [predictedUniversityList]);
  const universityOptionData: SelectOptionFormat[] = isPredictionListShown ? predictedUniversityOptionData : historicalUniversityOptionData;

  // PI card list
  const PICardElemementList = useMemo(() => selectedPICardListData.map((researcherData) => {
    return (
      <div key={researcherData.researcherID}>
        <div
          id={`${researcherData.demographicInfo.fullName}-${researcherData.researcherID}-pi-card`}
          onClick={(e) => handleOnClickPICard(e)}
        >
          <PICard
            viewParam={viewSize.PIStatisticsViewCard}
            PIStatisticsData={researcherData}
            isPredictionMode={isPredictionListShown}
          />
        </div>
      </div>
    );
  }), [selectedPICardListData, handleOnClickPICard, isPredictionListShown]);

  return (
    <div className="pi-view-layout-container"> {/* Add a new outer container for positioning */}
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
            Form: {
              labelFontSize: 15,
              itemMarginBottom: 2,
            },
            Radio: {

            }
          }
        }}
      >
          <div className="pi-view" ref={piViewRef}>
            <div className="pi-view-radio">
              <Radio.Group
                onChange={onRadioChange}
                value={radioValue}
                optionType="button"
                size="small"
              >
                <Radio.Button className="radio-button-statistics" value="Statistics">Statistics</Radio.Button>
                <Radio.Button className="radio-button-pi-list" value="PI List">List</Radio.Button>
              </Radio.Group>
            </div>
            <Spin tip="Loading" spinning={isPIViewLoading || isPredictionPending} size="large">
              <div className="pi-statistics-subview" style={{ display: isPIStatisticsDisplay }}>
                {modeHeader(isPredictionTopicSelected ? predictionStatisticsExplanation : modeNote)}
                {statisticsEmptyHint && <div className="pi-view-empty-hint">{statisticsEmptyHint}</div>}
                <div className="demographic-part">
                  <SubTitle title="Demographic" />
                  <div className="demographic-part-content">
                    <div className="chart-div radar-chart-part">
                      <div className="gender-part" ref={radarAndDonutChartParentDivRef}>
                        <div className="demographic-title">Gender</div>
                        <div className="demographic-donut-radar-graph">
                          <div className="legend">
                            {
                              _.map(colorMapGender, (color, attributeName) => (
                                <div key={attributeName} className="legend-item">
                                  <span className="legend-color" style={{ backgroundColor: colorMapGender[attributeName] }}></span>
                                  <span className="legend-name">{attributeName}</span>
                                </div>
                              ))
                            }
                          </div>
                          <div className="gender-donut-radar-chart" style={{ width: donutChartDiameter, height: donutChartDiameter }}>
                            <DonutAndRadarChart
                              // DonutChart
                              donutChartDataOuter={piViewGenderDonutChartDataOuter}
                              donutChartDataInner={piViewGenderDonutChartDataInner}
                              donutChartDiameter={donutChartDiameter}
                              donutChartColorMap={colorMapGender}

                              // RadarChart
                              radarChartTitle="gender-radar-chart"
                              radarChartData={piViewGenderRadarChartData}
                              radarChartDiameter={radarChartDiameter}
                              radarChartColorMap={colorMapGender}
                            />
                          </div>
                        </div>
                      </div>
                      <div className="career-age-part">
                        <div className="demographic-title">Career Age</div>
                        <div className="demographic-donut-radar-graph">
                          <div className="legend">
                            {
                              _.map(colorMapCareerAge, (color, attributeName) => (
                                <div key={attributeName} className="legend-item">
                                  <span className="legend-color" style={{ backgroundColor: colorMapCareerAge[attributeName] }}></span>
                                  <span className="legend-name">{attributeName}</span>
                                </div>
                              ))
                            }
                          </div>
                          <div className="career-age-donut-radar-chart" style={{ width: donutChartDiameter, height: donutChartDiameter }}>
                            <DonutAndRadarChart
                              // DonutChart
                              donutChartDataOuter={piViewCareerAgeDonutChartDataOuter}
                              donutChartDataInner={piViewCareerAgeDonutChartDataInner}
                              donutChartDiameter={donutChartDiameter}
                              donutChartColorMap={colorMapCareerAge}

                              // RadarChart
                              radarChartTitle="career-age-radar-chart"
                              radarChartData={piViewCareerAgeRadarChartData}
                              radarChartDiameter={radarChartDiameter}
                              radarChartColorMap={colorMapCareerAge}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="chart-div bar-chart-div">
                      <div className="demographic-title">Affiliation</div>
                      <div className="demographic-bar-graph">
                        {universityBarChart}
                      </div>
                    </div>
                    <div className="chart-div bar-chart-div">
                      <div className="demographic-title">Science Field</div>
                      <div className="demographic-bar-graph">
                        {sciFieldBarChart}
                      </div>
                    </div>
                  </div>
                </div>
                <div className="science-metric-part">
                  <SubTitle title="Science Metric" help="All metrics are calculated based on data from 2021 and earlier." />
                  <div className="science-metric-part-content">
                    <div className="chart-div">
                      <div className="science-metric-title">
                        H-index
                      </div>
                      <div className="science-metric-graph">
                        <AreaChart
                          chartTitle="H-index"
                          data={piViewHIndexAreaChartData}
                          width={barAndAreaChartWidth}
                          height={areaChartHeight}
                          color={areaChartColor}
                          drawLabel={false}
                        />
                      </div>
                    </div>
                    <div className="chart-div">
                      <div className="science-metric-title">
                        Productivity
                      </div>
                      <div className="science-metric-graph">
                        <AreaChart
                          chartTitle="Productivity"
                          data={piViewProductivityAreaChartData}
                          width={barAndAreaChartWidth}
                          height={areaChartHeight}
                          color={areaChartColor}
                          drawLabel={false}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="chart-div pi-list-subview" style={{ display: isPIListDisplay }}>
                <div className="card-list-container" style={{ overflow:'auto' }} ref={cardListContainerRef}>
                  {modeHeader(isPredictionListShown && !listEmptyHint ? predictionListExplanation : modeNote)}
                  {listEmptyHint && <div className="pi-view-empty-hint">{listEmptyHint}</div>}
                  {/* Same antd form layout as the Query View, so the field spacing matches */}
                  <Form className="card-list-sort" size="middle" layout="vertical">
                    <Form.Item label="Rank by">
                      <Select
                        size="small"
                        style={{ width: '100%' }}
                        placeholder="Rank By"
                        value={rankByField}
                        onChange={handleSelectChange}
                        options={[
                          { value: PICardSortMetric.TOTALGRANTS, label: 'Total grants' },
                          { value: PICardSortMetric.TOTALPUBLICATIONS, label: 'Total publications' },
                          { value: PICardSortMetric.HINDEX, label: 'H-index' },
                          { value: PICardSortMetric.PRODUCTIVITY, label: 'Productivity' },
                        ]}
                    />
                    </Form.Item>
                    <Form.Item label="Rank order">
                      <Select
                        size="small"
                        style={{ width: '100%' }}
                        placeholder="Rank Order"
                        value={rankOrder}
                        onChange={handleSelectOrderChange}
                        options={[
                        { value: 'ascending', label: 'Ascending' },
                        { value: 'descending', label: 'Descending' },
                      ]}
                    />
                    </Form.Item>
                    <Form.Item label="Filter by university">
                      <Select
                        showSearch
                        size="small"
                        style={{ width: '100%' }}
                        placeholder="Select University"
                        value={selectedUniversity}
                        optionFilterProp="children"
                        filterOption={handleSelectUniversityfilterOption}
                        onChange={handleSelectUniversityChange}
                        options={universityOptionData}
                    />
                    </Form.Item>
                  </Form>
                  <div className="card-list-pagination">
                    <Pagination
                      size="small"
                      current={shownPage}
                      pageSize={PI_CARD_PAGE_SIZE}
                      total={shownCardListTotal}
                      showSizeChanger={false}
                      showLessItems
                      onChange={handlePageChange}
                  />
                  </div>
                  <div className="card-list">
                    {PICardElemementList}
                  </div>
                </div>
              </div>
            </Spin>
          </div>
        </ConfigProvider>
      </Panel>
    </div>
  );
};

export default PIView;
