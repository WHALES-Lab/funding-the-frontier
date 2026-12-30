import { EMPTY_GRANT_SELECTION } from '../../../../types/grantSelection';
import { FunctionComponent as FC, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { bindActionCreators } from 'redux';
import { State, actionCreators } from '../../../../state';
import './index.scss';

import { Slider, Form, ConfigProvider, Select, Button } from 'antd';
import { SearchOutlined } from '@ant-design/icons';

import Panel from '../../common/Panel';
import SubTitle from '../../common/SubTitle';
import { GlobalStyle } from '../../../../types/style';
import {
  funderOrganizationHierarchy,
  queryViewData,
  CitationFlowType,
  ImpactType,
} from '../../../../types/data.global';
import { QueryViewTypes } from '../../../../types/data';

// Compact currency for slider readouts, e.g. $1.2B
const compactUSD = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 } as Intl.NumberFormatOptions);
const formatCompactUSD = (v: number) => compactUSD.format(v);

interface QueryViewProps {
  viewParam: GlobalStyle.ViewSize;
  panelParam: GlobalStyle.PanelStyle;
  viewName: string;
}

const QueryView: FC<QueryViewProps> = (props) => {
  const { viewParam, panelParam, viewName } = props;

  const dispatch = useDispatch();
  const {
    getGrantSelection,
    setQueryViewFolded,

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

  // UI reducer
  const impactType: string = useSelector((state: State) => state.uiReducer?.impactType) as string;

  const emptyFundingAgency = {
    funderGridID: '',
    funderName: '',
  };

  const [startYear, setStartYear] = useState<number[]>([2000, 2021]);
  const endYear = [2000, 2030];
  const [fundingUSD, setFundingUSD] = useState<number[]>([0, 4000000000]);
  const [country, setCountry] = useState<string>('United States');

  const [selectedFundingAgency, setSelectedFundingAgency] = useState<QueryViewTypes.FunderOrganizationHierarchy>(funderOrganizationHierarchy[0]);
  const [subInstitutes, setSubInstitutes] = useState<QueryViewTypes.FunderOrganizationHierarchyUnit[]>(funderOrganizationHierarchy[0].childrenList);
  const [selectedSubInstitute, setSelectedSubInstitute] = useState<QueryViewTypes.FunderOrganizationHierarchyUnit>(funderOrganizationHierarchy[0].childrenList[0]);


  // Reset every view before new data comes in
  const resetAllViews = () => {
    // Newly added for this handleConfirmButton(): clean mainview data
    // No need to add this for the other two cases: <Panel> > `handleChangeImpactTypeDropdown()`, upper-right view > confirm button -- because no backend recalculation is needed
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
  };

  // Load the views for a query
  const runQuery = (params: QueryViewTypes.QueryViewAPIParams) => {
    Promise.resolve()
    .then(() => {
      resetAllViews();
    })
    .then(() => {
      // Call backend API to update all views
      const updateAllViews = async () => {
        try {
          // Update UI: fold Query View
          setQueryViewFolded(true);

          await getGrantSelection(params);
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
      console.error('Error in runQuery:', error);
    });
  };

  const onStartTimeChangeComplete = (value: number | number[]) => {
    setStartYear(value as number[]);
  };

  const onFundingUSDChangeComplete = (value: number | number[]) => {
    setFundingUSD(value as number[]);
  };

  const handleCountryChange = (value: string) => {
    setCountry(value);
  };

  const handleFundingAgencyChange = (value: string) => {
    const selectedFundingAgency = queryViewData.funderOrganizationHierarchy.find(funder => funder.self.funderGridID === value);
    setSelectedFundingAgency(selectedFundingAgency ? selectedFundingAgency : funderOrganizationHierarchy[0]);
    setSubInstitutes(selectedFundingAgency ? selectedFundingAgency.childrenList : []);
    setSelectedSubInstitute(undefined as unknown as QueryViewTypes.FunderOrganizationHierarchyUnit);
  };

  const handleSubInstituteChange = (value: string) => {
    const selectedSubInstitute = subInstitutes.find(institutes => institutes.funderGridID === value);
    setSelectedSubInstitute(selectedSubInstitute ? selectedSubInstitute : funderOrganizationHierarchy[0].childrenList[0]);
  };

  // HandleConfirmButton: call backend to update all views
  const handleConfirmButton = () => {
    runQuery({
      startYear,
      endYear,
      fundingUSD,
      country,
      fundingAgency: selectedFundingAgency ? selectedFundingAgency.self : emptyFundingAgency,
      subInstitute: selectedSubInstitute ? [selectedSubInstitute] : (selectedFundingAgency ? selectedFundingAgency.childrenList : []),
    });
  };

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
        }}
      >
        <div className="query-view" >
          <div className="grant-part">
            <SubTitle title="Grant" />
            <div className="grant-part-content">
              <Form
                size="middle"
                layout="vertical"
                  >
                <Form.Item label="Start Year">
                  <Slider
                    range
                    defaultValue={startYear}
                    min = {queryViewData.startYearRange[0]}
                    max = {queryViewData.startYearRange[1]}
                    onChangeComplete={onStartTimeChangeComplete}
                        />
                </Form.Item>
                <Form.Item label="Funding (USD)">
                  <Slider
                    range
                    defaultValue={fundingUSD}
                    min = {queryViewData.fundingUSDRange[0]}
                    max = {queryViewData.fundingUSDRange[1]}
                    tooltip={{ formatter: (v) => formatCompactUSD(v ?? 0) }}
                    onChangeComplete={onFundingUSDChangeComplete}
                        />
                </Form.Item>
              </Form>
            </div>
          </div>
          <div className="funding-agency-part">
            <SubTitle title="Funding Agency" />
            <div className="funding-agency-part-content">
              <Form
                size="middle"
                layout="vertical"
                    >
                <Form.Item label="Country">
                  <Select
                    value={country}
                    size="small"
                    onChange={handleCountryChange}
                    defaultValue="United States"
                    options={queryViewData.countryList.map(country => {
                            return {
                              value: country,
                              label: country,
                            };
                          })}
                        />
                </Form.Item>
                <Form.Item label="Agency">
                  <Select
                    value={selectedFundingAgency? selectedFundingAgency.self.funderName : '--'}
                    size="small"
                    onChange={handleFundingAgencyChange}
                    options={
                            funderOrganizationHierarchy.map(funder => {
                              return {
                                value: funder.self.funderGridID,
                                label: funder.self.funderName,
                              };
                            }
                          )}
                        />
                </Form.Item>
                <Form.Item label="Sub-agency">
                  <Select
                    value={selectedSubInstitute? selectedSubInstitute.funderName : '--'}
                    size="small"
                    onChange={handleSubInstituteChange}
                    options={
                            subInstitutes.map(subInstitute => {
                              return {
                                value: subInstitute.funderGridID,
                                label: subInstitute.funderName,
                              };
                            }
                          )}
                        />
                </Form.Item>
              </Form>
            </div>
          </div>
          <div className="comfirm-button">
            <Button type="primary" icon={<SearchOutlined />} onClick={handleConfirmButton}>Query</Button>
          </div>
        </div>
      </ConfigProvider>
    </Panel>
  );
};

export default QueryView;
