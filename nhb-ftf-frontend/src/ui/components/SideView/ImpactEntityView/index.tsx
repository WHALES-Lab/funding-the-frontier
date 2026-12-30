import { GrantSelection } from '../../../../types/grantSelection';
import { FunctionComponent as FC, useEffect, useState, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { bindActionCreators } from 'redux';
import { actionCreators, State } from '../../../../state';
import './index.scss';

// Components
import Panel from '../../common/Panel';
import SubTitle from '../../common/SubTitle';
import BarChart from '../../common/Visualization/BarChart';
import { Spin, ConfigProvider } from 'antd';

// Types
import { impactEntityViewStyle } from '../../../../types/style.global';
import { GlobalStyle } from '../../../../types/style';
import { GrantViewTypes, InteractionTypes, MainViewTypes } from '../../../../types/data';
import { ImpactType, EntityType } from '../../../../types/data.global';

// Utils
import ChartUnit from './ChartUnit';

interface ImpactEntityViewProps {
  viewParam: GlobalStyle.ViewSize;
  panelParam: GlobalStyle.PanelStyle;
  viewName: string;
}

const ImpactEntityView: FC<ImpactEntityViewProps> = (props) => {
  const { viewParam, panelParam, viewName } = props;

  const dispatch = useDispatch();
  const {
    getImpactEntityViewDirectPaperData,
    getImpactEntityViewDirectPatentData,
    getImpactEntityViewDirectClinicalTrialData,
    getImpactEntityViewDirectClinicalTrialTypeData,
    getImpactEntityViewIndirectPatentData,
    getImpactEntityViewIndirectClinicalTrialData,
    getImpactEntityViewIndirectClinicalTrialTypeData,
    getImpactEntityViewIndirectPolicyData,
    getImpactEntityViewIndirectPolicySourceCountryData,
    getImpactEntityViewIndirectPolicySourceTitleData,
    getImpactEntityViewIndirectNewsfeedData,

    updateImpactEntityViewLoading,
  } = bindActionCreators(actionCreators, dispatch);

  // Data reducer
  const grantSelection: GrantSelection = useSelector((state: State) => state.dataReducer?.grantSelection) as GrantSelection;
  const impactEntityPaperDirectData: GrantViewTypes.BarChartDataUnit[] = useSelector((state: State) => state.dataReducer?.impactEntityPaperDirectData) as GrantViewTypes.BarChartDataUnit[];
  const impactEntityPatentDirectData: GrantViewTypes.BarChartDataUnit[] = useSelector((state: State) => state.dataReducer?.impactEntityPatentDirectData) as GrantViewTypes.BarChartDataUnit[];
  const impactEntityClinicalTrialPhaseDirectData: GrantViewTypes.BarChartDataUnit[] = useSelector((state: State) => state.dataReducer?.impactEntityClinicalTrialPhaseDirectData) as GrantViewTypes.BarChartDataUnit[];
  const impactEntityClinicalTrialTypeDirectData: GrantViewTypes.BarChartDataUnit[] = useSelector((state: State) => state.dataReducer?.impactEntityClinicalTrialTypeDirectData) as GrantViewTypes.BarChartDataUnit[];
  const impactEntityPatentIndirectData: GrantViewTypes.BarChartDataUnit[] = useSelector((state: State) => state.dataReducer?.impactEntityPatentIndirectData) as GrantViewTypes.BarChartDataUnit[];
  const impactEntityClinicalTrialPhaseIndirectData: GrantViewTypes.BarChartDataUnit[] = useSelector((state: State) => state.dataReducer?.impactEntityClinicalTrialPhaseIndirectData) as GrantViewTypes.BarChartDataUnit[];
  const impactEntityClinicalTrialTypeIndirectData: GrantViewTypes.BarChartDataUnit[] = useSelector((state: State) => state.dataReducer?.impactEntityClinicalTrialTypeIndirectData) as GrantViewTypes.BarChartDataUnit[];
  const impactEntityPolicyIndirectData: GrantViewTypes.BarChartDataUnit[] = useSelector((state: State) => state.dataReducer?.impactEntityPolicyIndirectData) as GrantViewTypes.BarChartDataUnit[];
  const impactEntityPolicySourceCountryIndirectData: GrantViewTypes.BarChartDataUnit[] = useSelector((state: State) => state.dataReducer?.impactEntityPolicySourceCountryIndirectData) as GrantViewTypes.BarChartDataUnit[];
  const impactEntityPolicySourceTitleIndirectData: GrantViewTypes.BarChartDataUnit[] = useSelector((state: State) => state.dataReducer?.impactEntityPolicySourceTitleIndirectData) as GrantViewTypes.BarChartDataUnit[];
  const impactEntityNewsfeedIndirectData: GrantViewTypes.BarChartDataUnit[] = useSelector((state: State) => state.dataReducer?.impactEntityNewsfeedIndirectData) as GrantViewTypes.BarChartDataUnit[];
  const highlightedGrantFieldNode: MainViewTypes.HighlightedGrantFieldNode = useSelector((state: State) => state.dataReducer?.highlightedGrantFieldNode) as MainViewTypes.HighlightedGrantFieldNode;

  // UI reducer
  const isImpactEntityViewLoading: boolean = useSelector((state: State) => state.dataReducer?.isImpactEntityViewLoading) as boolean;
  const impactType: string = useSelector((state: State) => state.uiReducer?.impactType) as string;
  const fieldLevelRange: InteractionTypes.UIParamFieldLevelRangeDict = useSelector((state: State) => state.uiReducer?.fieldLevelRange) as InteractionTypes.UIParamFieldLevelRangeDict;
  const selectedImpactEntityField: { [entity: string]: string } = useSelector((state: State) => state.uiReducer?.selectedImpactEntityField) as { [entity: string]: string };

  // State variables
  const [isDirectImpactDisplay, setDirectImpactDisplay] = useState('block');
  const [isIndirectImpactDisplay, setIndirectImpactDisplay] = useState('none');
  const [isPaperTemporalVisible, setIsPaperTemporalVisible] = useState(false);
  const [isPatentTemporalVisible, setIsPatentTemporalVisible] = useState(false);
  const [isClinicalTrialTemporalVisible, setIsClinicalTrialTemporalVisible] = useState(false);
  const [isClinicalTrialTypeTemporalVisible, setIsClinicalTrialTypeTemporalVisible] = useState(false);
  const [isIndirectPatentTemporalVisible, setIsIndirectPatentTemporalVisible] = useState(false);
  const [isIndirectClinicalTrialTemporalVisible, setIsIndirectClinicalTrialTemporalVisible] = useState(false);
  const [isIndirectClinicalTrialTypeTemporalVisible, setIsIndirectClinicalTrialTypeTemporalVisible] = useState(false);
  const [isPolicyTemporalVisible, setIsPolicyTemporalVisible] = useState(false);
  const [isPolicySourceCountryTemporalVisible, setIsPolicySourceCountryTemporalVisible] = useState(false);
  const [isPolicySourceTitleTemporalVisible, setIsPolicySourceTitleTemporalVisible] = useState(false);
  const [isNewsfeedTemporalVisible, setIsNewsfeedTemporalVisible] = useState(false);
  // Loading related
  const [isDirectPaperLoading, setIsDirectPaperLoading] = useState(false);
  const [isDirectPatentLoading, setIsDirectPatentLoading] = useState(false);
  const [isDirectClinicalTrialLoading, setIsDirectClinicalTrialLoading] = useState(false);
  const [isIndirectPatentLoading, setIsIndirectPatentLoading] = useState(false);
  const [isIndirectClinicalTrialLoading, setIsIndirectClinicalTrialLoading] = useState(false);
  const [isIndirectPolicyLoading, setIsIndirectPolicyLoading] = useState(false);
  const [isIndirectNewsfeedLoading, setIsIndirectNewsfeedLoading] = useState(false);

  /** The topic selected for this entity type, or 'all'. */
  const selectedField = (entityType: string) =>
    Object.keys(selectedImpactEntityField).length === 1 ? selectedImpactEntityField[entityType] ?? 'all' : 'all';

  /** Fetch the Impact Entity View data whenever grantSelection changes (results go to the data reducer). */
  const updateDirectPaperSubview = async (entityField = selectedField(EntityType.PAPER), grantFieldID = highlightedGrantFieldNode.grantFieldID) => {
    setIsDirectPaperLoading(true);
    try {
      await getImpactEntityViewDirectPaperData(grantSelection, entityField, fieldLevelRange['paper'][fieldLevelRange['paper'].length - 1], grantFieldID);
    } catch (error) {
      console.error(error);
    } finally {
      setIsDirectPaperLoading(false);
    }
  };

  const updateDirectPatentSubview = async (entityField = selectedField(EntityType.PATENT), grantFieldID = highlightedGrantFieldNode.grantFieldID) => {
    setIsDirectPatentLoading(true);
    try {
      await getImpactEntityViewDirectPatentData(grantSelection, entityField, fieldLevelRange['patent'][fieldLevelRange['patent'].length - 1], grantFieldID);
    } catch (error) {
      console.error(error);
    } finally {
      setIsDirectPatentLoading(false);
    }
  };

  const updateDirectClinicalTrialSubview = async (entityField = selectedField(EntityType.CLINICAL_TRIAL), grantFieldID = highlightedGrantFieldNode.grantFieldID) => {
    setIsDirectClinicalTrialLoading(true);
    try {
      await Promise.all([
        getImpactEntityViewDirectClinicalTrialData(grantSelection, entityField, fieldLevelRange['clinical_trial'][fieldLevelRange['clinical_trial'].length - 1], grantFieldID),
        getImpactEntityViewDirectClinicalTrialTypeData(grantSelection, entityField, fieldLevelRange['clinical_trial'][fieldLevelRange['clinical_trial'].length - 1], grantFieldID),
      ]);
    } catch (error) {
      console.error(error);
    } finally {
      setIsDirectClinicalTrialLoading(false);
    }
  };

  const updateIndirectPatentSubview = async (entityField = selectedField(EntityType.PATENT), grantFieldID = highlightedGrantFieldNode.grantFieldID) => {
    setIsIndirectPatentLoading(true);
    try {
      await getImpactEntityViewIndirectPatentData(grantSelection, entityField, fieldLevelRange['patent'][fieldLevelRange['patent'].length - 1], grantFieldID);
    } catch (error) {
      console.error(error);
    } finally {
      setIsIndirectPatentLoading(false);
    }
  };

  const updateIndirectClinicalTrialSubview = async (entityField = selectedField(EntityType.CLINICAL_TRIAL), grantFieldID = highlightedGrantFieldNode.grantFieldID) => {
    setIsIndirectClinicalTrialLoading(true);
    try {
      await Promise.all([
        getImpactEntityViewIndirectClinicalTrialData(grantSelection, entityField, fieldLevelRange['clinical_trial'][fieldLevelRange['clinical_trial'].length - 1], grantFieldID),
        getImpactEntityViewIndirectClinicalTrialTypeData(grantSelection, entityField, fieldLevelRange['clinical_trial'][fieldLevelRange['clinical_trial'].length - 1], grantFieldID),
      ]);
    } catch (error) {
      console.error(error);
    } finally {
      setIsIndirectClinicalTrialLoading(false);
    }
  };

  const updateIndirectPolicySubview = async (entityField = selectedField(EntityType.POLICY), grantFieldID = highlightedGrantFieldNode.grantFieldID) => {
    setIsIndirectPolicyLoading(true);
    try {
      await Promise.all([
        getImpactEntityViewIndirectPolicyData(grantSelection, entityField, fieldLevelRange['policy'][fieldLevelRange['policy'].length - 1], grantFieldID),
        getImpactEntityViewIndirectPolicySourceCountryData(grantSelection, entityField, fieldLevelRange['policy'][fieldLevelRange['policy'].length - 1], grantFieldID),
        getImpactEntityViewIndirectPolicySourceTitleData(grantSelection, entityField, fieldLevelRange['policy'][fieldLevelRange['policy'].length - 1], grantFieldID),
      ]);
    } catch (error) {
      console.error(error);
    } finally {
      setIsIndirectPolicyLoading(false);
    }
  };

  const updateIndirectNewsfeedSubview = async (entityField = selectedField(EntityType.NEWSFEED), grantFieldID = highlightedGrantFieldNode.grantFieldID) => {
    setIsIndirectNewsfeedLoading(true);
    try {
      await getImpactEntityViewIndirectNewsfeedData(grantSelection, entityField, fieldLevelRange['newsfeed'][fieldLevelRange['newsfeed'].length - 1], grantFieldID);
    } catch (error) {
      console.error(error);
    } finally {
      setIsIndirectNewsfeedLoading(false);
    }
  };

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

  useEffect(() => {
    updateImpactEntityViewLoading(false);

    updateDirectPaperSubview();
    updateDirectPatentSubview();
    updateDirectClinicalTrialSubview();
    updateIndirectPatentSubview();
    updateIndirectClinicalTrialSubview();
    updateIndirectPolicySubview();
    updateIndirectNewsfeedSubview();
  }, [grantSelection]);

  // The chart that is filtered by the selected topic. A ref, so that the next topic knows which one to reset
  const filteredSubview = useRef('');
  useEffect(() => {
    updateImpactEntityViewLoading(false);
    const isDirect = impactType === ImpactType.DIRECT_IMPACT;
    const subviews: { [name: string]: (entityField?: string, grantFieldID?: string) => void } = {
      [`direct-${EntityType.PAPER}`]: updateDirectPaperSubview,
      [`direct-${EntityType.PATENT}`]: updateDirectPatentSubview,
      [`direct-${EntityType.CLINICAL_TRIAL}`]: updateDirectClinicalTrialSubview,
      [`indirect-${EntityType.PATENT}`]: updateIndirectPatentSubview,
      [`indirect-${EntityType.CLINICAL_TRIAL}`]: updateIndirectClinicalTrialSubview,
      [`indirect-${EntityType.POLICY}`]: updateIndirectPolicySubview,
      [`indirect-${EntityType.NEWSFEED}`]: updateIndirectNewsfeedSubview,
    };

    const entityTypes = Object.keys(selectedImpactEntityField);
    const current = entityTypes.length === 1 ? `${isDirect ? 'direct' : 'indirect'}-${entityTypes[0]}` : '';
    const previous = filteredSubview.current;
    filteredSubview.current = current;

    // The topic was deselected, or the new one belongs to another chart: show all data again
    if (previous !== current) subviews[previous]?.('all', '');
    subviews[current]?.();
  }, [selectedImpactEntityField]);

  // Handle user interaction to communicate with backend
  // Pass (no interactions in this view)

  // Event handlers
  const togglePaperBarOrTempView = () => {
    setIsPaperTemporalVisible(!isPaperTemporalVisible);
  };
  const togglePatentBarOrTempView = () => {
    setIsPatentTemporalVisible(!isPatentTemporalVisible);
  };
  const toggleClinicalTrialBarOrTempView = () => {
    setIsClinicalTrialTemporalVisible(!isClinicalTrialTemporalVisible);
  };
  const toggleClinicalTrialTypeBarOrTempView = () => {
    setIsClinicalTrialTypeTemporalVisible(!isClinicalTrialTypeTemporalVisible);
  };
  const toggleIndirectPatentBarOrTempView = () => {
    setIsIndirectPatentTemporalVisible(!isIndirectPatentTemporalVisible);
  };
  const toggleIndirectClinicalTrialBarOrTempView = () => {
    setIsIndirectClinicalTrialTemporalVisible(!isIndirectClinicalTrialTemporalVisible);
  };
  const toggleIndirectClinicalTrialTypeBarOrTempView = () => {
    setIsIndirectClinicalTrialTypeTemporalVisible(!isIndirectClinicalTrialTypeTemporalVisible);
  };
  const togglePolicyBarOrTempView = () => {
    setIsPolicyTemporalVisible(!isPolicyTemporalVisible);
  };
  const togglePolicySourceCountryBarOrTempView = () => {
    setIsPolicySourceCountryTemporalVisible(!isPolicySourceCountryTemporalVisible);
  };
  const togglePolicySourceTitleBarOrTempView = () => {
    setIsPolicySourceTitleTemporalVisible(!isPolicySourceTitleTemporalVisible);
  };
  const toggleNewsfeedBarOrTempView = () => {
    setIsNewsfeedTemporalVisible(!isNewsfeedTemporalVisible);
  };

  // Visualization
  const barChartParentDivRef = useRef<HTMLDivElement>(null);
  const [barChartParentDivSize, setBarChartParentDivSize] = useState({ width: 0, height: 0 });
  const [barChartWidth, setBarChartWidth] = useState(0);
  const resizeTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  useEffect(() => {
    if (!barChartParentDivRef.current) return;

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
        const currentSize = barChartParentDivSize;

        if (Math.abs(newWidth - currentSize.width) > threshold ||
            Math.abs(newHeight - currentSize.height) > threshold) {

          // Use requestAnimationFrame to batch DOM updates
          requestAnimationFrame(() => {
            setBarChartParentDivSize({ width: newWidth, height: newHeight });
            setBarChartWidth(Math.max(0, cr.width));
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

    ro.observe(barChartParentDivRef.current);

    return () => {
      if (resizeTimeoutRef.current) {
        clearTimeout(resizeTimeoutRef.current);
      }
      ro.disconnect();
    };
  }, [barChartParentDivSize.width, barChartParentDivSize.height]);

  const barChartHeight = impactEntityViewStyle.barChart.height;
  const barChartWithLabelHeight = impactEntityViewStyle.barChart.height + impactEntityViewStyle.barChart.labelMarginBottom;
  const paperBarChart: JSX.Element = <BarChart width={barChartWidth} height={barChartHeight} heightWithLabel={barChartWithLabelHeight} chartTitle="Paper" data={impactEntityPaperDirectData} />;
  const patentBarChart: JSX.Element = <BarChart width={barChartWidth} height={barChartHeight} heightWithLabel={barChartWithLabelHeight} chartTitle="Patent" data={impactEntityPatentDirectData} />;
  const clinicalTrialPhaseBarChart: JSX.Element = <BarChart width={barChartWidth} height={barChartHeight} heightWithLabel={barChartWithLabelHeight} chartTitle="Clinical-Trial-Phase" data={impactEntityClinicalTrialPhaseDirectData} />;
  const clinicalTrialTypeBarChart: JSX.Element = <BarChart width={barChartWidth} height={barChartHeight} heightWithLabel={barChartWithLabelHeight} chartTitle="Clinical-Trial-Type" data={impactEntityClinicalTrialTypeDirectData} />;
  const indirectPatentBarChart: JSX.Element = <BarChart width={barChartWidth} height={barChartHeight} heightWithLabel={barChartWithLabelHeight} chartTitle="Patent" data={impactEntityPatentIndirectData} />;
  const indirectClinicalTrialPhaseBarChart: JSX.Element = <BarChart width={barChartWidth} height={barChartHeight} heightWithLabel={barChartWithLabelHeight} chartTitle="Clinical-Trial-Phase" data={impactEntityClinicalTrialPhaseIndirectData} />;
  const indirectClinicalTrialTypeBarChart: JSX.Element = <BarChart width={barChartWidth} height={barChartHeight} heightWithLabel={barChartWithLabelHeight} chartTitle="Clinical-Trial-Type" data={impactEntityClinicalTrialTypeIndirectData} />;
  const policyBarChart: JSX.Element = <BarChart width={barChartWidth} height={barChartHeight} heightWithLabel={barChartWithLabelHeight} chartTitle="Policy" data={impactEntityPolicyIndirectData} />;
  const policySourceCountryBarChart: JSX.Element = <BarChart width={barChartWidth} height={barChartHeight} heightWithLabel={barChartWithLabelHeight} chartTitle="Policy" data={impactEntityPolicySourceCountryIndirectData} />;
  const policySourceTitleBarChart: JSX.Element = <BarChart width={barChartWidth} height={barChartHeight} heightWithLabel={barChartWithLabelHeight} chartTitle="Policy" data={impactEntityPolicySourceTitleIndirectData} />;
  const newsfeedBarChart: JSX.Element = <BarChart width={barChartWidth} height={barChartHeight} heightWithLabel={barChartWithLabelHeight} chartTitle="Newsfeed" data={impactEntityNewsfeedIndirectData} />;

  return (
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
              labelFontSize: 14,
              itemMarginBottom: 0,
            },
          }
        }}
      >
        <Spin tip="Loading" spinning={isImpactEntityViewLoading} size="large">
          <div className="impact-entity-view" ref={barChartParentDivRef}>
            <div className="direct-impact-entity-subview" style={{ display: isDirectImpactDisplay }}>
              <div className="paper-part">
                <SubTitle title="Paper" help="Topic Level Attributes: Paper Field" />
                <Spin tip="Loading" spinning={isDirectPaperLoading} size="small">
                  <ChartUnit title="University" isTemporalVisible={isPaperTemporalVisible} toggleTemporalView={togglePaperBarOrTempView} chart={paperBarChart} />
                </Spin>
              </div>
              <div className="patent-part">
                <SubTitle title="Patent" help="Topic Level Attributes: CPC Category" />
                <Spin tip="Loading" spinning={isDirectPatentLoading} size="small">
                  <ChartUnit title="Assignee" isTemporalVisible={isPatentTemporalVisible} toggleTemporalView={togglePatentBarOrTempView} chart={patentBarChart} />
                </Spin>
              </div>
              <div className="clinical-trial-part">
                <SubTitle title="Clinical Trial" help="Topic Level Attributes: Mesh Term" />
                <Spin tip="Loading" spinning={isDirectClinicalTrialLoading} size="small">
                  <ChartUnit title="Phase" isTemporalVisible={isClinicalTrialTemporalVisible} toggleTemporalView={toggleClinicalTrialBarOrTempView} chart={clinicalTrialPhaseBarChart} />
                  <ChartUnit title="Type" isTemporalVisible={isClinicalTrialTypeTemporalVisible} toggleTemporalView={toggleClinicalTrialTypeBarOrTempView} chart={clinicalTrialTypeBarChart} />
                </Spin>
              </div>
            </div>
            <div className="indirect-impact-entity-subview" style={{ display: isIndirectImpactDisplay }}>
              <div className="indirect-patent-part">
                <SubTitle title="Patent" help="Topic Level Attributes: CPC Category" />
                <Spin tip="Loading" spinning={isIndirectPatentLoading} size="small">
                  <ChartUnit title="Assignee" isTemporalVisible={isIndirectPatentTemporalVisible} toggleTemporalView={toggleIndirectPatentBarOrTempView} chart={indirectPatentBarChart} />
                </Spin>
              </div>
              <div className="indirect-clinical-trial-part">
                <SubTitle title="Clinical Trial" help="Topic Level Attributes: Mesh Term" />
                <Spin tip="Loading" spinning={isIndirectClinicalTrialLoading} size="small">
                  <ChartUnit title="Phase" isTemporalVisible={isIndirectClinicalTrialTemporalVisible} toggleTemporalView={toggleIndirectClinicalTrialBarOrTempView} chart={indirectClinicalTrialPhaseBarChart} />
                  <ChartUnit title="Type" isTemporalVisible={isIndirectClinicalTrialTypeTemporalVisible} toggleTemporalView={toggleIndirectClinicalTrialTypeBarOrTempView} chart={indirectClinicalTrialTypeBarChart} />
                </Spin>
              </div>
              <div className="policy-part">
                <SubTitle title="Policy" help="Topic Level Attributes: Policy Field" />
                <Spin tip="Loading" spinning={isIndirectPolicyLoading} size="small">
                  <ChartUnit title="policy_source_type" isTemporalVisible={isPolicyTemporalVisible} toggleTemporalView={togglePolicyBarOrTempView} chart={policyBarChart} />
                  <ChartUnit title="policy_source_country" isTemporalVisible={isPolicySourceCountryTemporalVisible} toggleTemporalView={togglePolicySourceCountryBarOrTempView} chart={policySourceCountryBarChart} />
                  <ChartUnit title="policy_source_title" isTemporalVisible={isPolicySourceTitleTemporalVisible} toggleTemporalView={togglePolicySourceTitleBarOrTempView} chart={policySourceTitleBarChart} />
                </Spin>
              </div>
              <div className="newsfeed-part">
                <SubTitle title="Newsfeed" help="Topic Level Attributes: Outlet or Author" />
                <Spin tip="Loading" spinning={isIndirectNewsfeedLoading} size="small">
                  <ChartUnit title="Country" isTemporalVisible={isNewsfeedTemporalVisible} toggleTemporalView={toggleNewsfeedBarOrTempView} chart={newsfeedBarChart} />
                </Spin>
              </div>
            </div>
          </div>
        </Spin>
      </ConfigProvider>
    </Panel>
  );
};

export default ImpactEntityView;
