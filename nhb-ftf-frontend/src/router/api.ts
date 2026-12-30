import axios, { AxiosResponse } from 'axios';
import { DEV_MODE, ROOT_URL as API } from './env';
import {
  GrantViewTypes,
  ImpactViewTypes,
  PIViewTypes,
  QueryViewTypes,
  InteractionTypes,
  MainViewTypes,
} from '../types/data';

import { openProgressStream } from './sseManager';
import { EMPTY_GRANT_SELECTION, GrantSelection } from '../types/grantSelection';
import { message } from 'antd';

// Utils
// uuid for progress manager (streaming output in mainview API)
export function uuid() {
  return ([1e7] as any+-1e3+-4e3+-8e3+-1e11).replace(/[018]/g, (c: any) =>
    (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> ((c as any) / 4)))).toString(16)
  );
}

// Check response
function checkResponse<T>(response: AxiosResponse<T>, fallback: T): T {
  if (response.status === 200) return response.data;
  console.error(`Data fetching error: ${response.status}`);
  if (DEV_MODE) {
    console.error(response);
    throw response;
  }
  return fallback;
}

// Query View
export async function getGrantSelectionAPI(params: QueryViewTypes.QueryViewAPIParams): Promise<GrantSelection> {
  const url = `${API}/get_grant_id_list`;
  const param = {
    start_year: params.startYear,
    end_year: params.endYear,
    funding_usd: params.fundingUSD,
    country: params.country,
    funding_agency: params.fundingAgency,
    sub_institute: params.subInstitute,
  };
  const response = await axios.post(url, param);
  const data: GrantSelection = checkResponse(response, EMPTY_GRANT_SELECTION);
  return data;
}
export async function getGrantSelectionUsingGrantFieldAPI(
  grantFieldCodeList: number[],
  grantSelection: GrantSelection
): Promise<GrantSelection> {
  const url = `${API}/get_grant_id_list_using_grant_field`;
  const param = {
    grant_topic_code_list: grantFieldCodeList,
    query_id: grantSelection.query_id,
  };
  const response = await axios.post(url, param);
  const data: GrantSelection = checkResponse(response, EMPTY_GRANT_SELECTION);
  return data;
}

// Grant View
export async function getGrantViewDataAPI(grantSelection: GrantSelection): Promise<GrantViewTypes.GrantViewPayload> {
  const url = `${API}/get_grant_view_data`;
  const param = {
    query_id: grantSelection.query_id,
  };
  const response = await axios.post(url, param);
  const data: GrantViewTypes.GrantViewPayload = checkResponse(response, []);
  return data;
}

// PI View
export async function getPIViewDataAPI(grantSelection: GrantSelection): Promise<PIViewTypes.PIViewPayload> {
  const url = `${API}/get_pi_view_data`;
  const param = {
    query_id: grantSelection.query_id,
  };
  const response = await axios.post(url, param);
  const data: PIViewTypes.PIViewPayload = checkResponse(response, []);
  return data;
}
export interface PICardListQuery {
  selected_university: string;
  selected_sort_metric: string;
  selected_sort_order: string;
  page_num: number;
  page_size: number;
}
const emptyPICardListPayload: PIViewTypes.PICardListPayload = { data: [], total: 0, fundedCount: 0 };
export async function getPIViewCardListDataAPI(
  grantSelection: GrantSelection,
  query: PICardListQuery
): Promise<PIViewTypes.PICardListPayload> {
  const url = `${API}/get_pi_view_card_list_data`;
  const param = {
    query_id: grantSelection.query_id,
    ...query,
  };

  const response = await axios.post(url, param);
  const data: PIViewTypes.PICardListPayload = checkResponse(response, emptyPICardListPayload);
  return data;
}
export async function getPIViewPredictedCardListDataAPI(
  predictedSelection: GrantSelection,
  scopeSelection: GrantSelection,
  query: PICardListQuery
): Promise<PIViewTypes.PICardListPayload> {
  const url = `${API}/get_pi_view_predicted_card_list_data`;
  const param = {
    predicted_query_id: predictedSelection.query_id,
    scope_query_id: scopeSelection.query_id,
    ...query,
  };

  const response = await axios.post(url, param);
  const data: PIViewTypes.PICardListPayload = checkResponse(response, emptyPICardListPayload);
  return data;
}
// Predicted grants of an impact topic: among the selected grants, and of the whole dataset
export async function getPredictedGrantsAPI(
  grantSelection: GrantSelection,
  fieldLevelDict: InteractionTypes.UIParamFieldLevelRangeDict,
  impactType: string,
  entity: string,
  fieldID: string,
): Promise<{ selected: GrantSelection, all: GrantSelection }> {
  const url = `${API}/get_predicted_grants`;
  const response = await axios.post(url, {
    query_id: grantSelection.query_id,
    field_level_dict: fieldLevelDict,
    impact_type: impactType,
    entity: entity,
    field_id: fieldID,
  });
  return checkResponse(response, { selected: EMPTY_GRANT_SELECTION, all: EMPTY_GRANT_SELECTION });
}
// University options of the prediction PI card list (all organizations of the PIs of the global predicted grants)
export async function getPIViewPredictedUniversityListAPI(
  predictedSelection: GrantSelection
): Promise<{ name: string, count: number }[]> {
  const url = `${API}/get_pi_view_predicted_university_list`;
  const response = await axios.post(url, { predicted_query_id: predictedSelection.query_id });
  const data: { name: string, count: number }[] = checkResponse(response, []);
  return data;
}

// Impact Type View [upper-right corner view]
export async function getImpactStatisticsViewDataAPI(
  grantSelection: GrantSelection
): Promise<ImpactViewTypes.ImpactStatisticsViewPayload> {
  const url = `${API}/get_impact_statistics_view_data`;
  const param = {
    query_id: grantSelection.query_id,
  };
  const response = await axios.post(url, param);
  const data: ImpactViewTypes.ImpactStatisticsViewPayload = checkResponse(response, []);
  return data;
}

// Impact Entity View [lower-right corner view]
export async function getImpactEntityViewDirectPaperDataAPI(
  grantSelection: GrantSelection,
  entity_topic: string,
  entity_level: string,
  grant_field_id: string
): Promise<ImpactViewTypes.ImpactEntityViewPayload>  {
  const url = `${API}/get_impact_entity_view_direct_paper_data`;
  const param = {
    query_id: grantSelection.query_id,
    entity_topic: entity_topic,
    entity_level: entity_level,
    grant_field_id: grant_field_id,
  };
  const response = await axios.post(url, param);
  const data: ImpactViewTypes.ImpactEntityViewPayload = checkResponse(response, []);
  return data;
}
export async function getImpactEntityViewDirectPatentDataAPI(
  grantSelection: GrantSelection,
  entity_topic: string,
  entity_level: string,
  grant_field_id: string
): Promise<ImpactViewTypes.ImpactEntityViewPayload>  {
  const url = `${API}/get_impact_entity_view_direct_patent_data`;
  const param = {
    query_id: grantSelection.query_id,
    entity_topic: entity_topic,
    entity_level: entity_level,
    grant_field_id: grant_field_id,
  };
  const response = await axios.post(url, param);
  const data: ImpactViewTypes.ImpactEntityViewPayload = checkResponse(response, []);
  return data;
}
export async function getImpactEntityViewDirectClinicalTrialDataAPI(
  grantSelection: GrantSelection,
  entity_topic: string,
  entity_level: string,
  grant_field_id: string
): Promise<ImpactViewTypes.ImpactEntityViewPayload>  {
  const url = `${API}/get_impact_entity_view_direct_clinical_trial_data`;
  const param = {
    query_id: grantSelection.query_id,
    entity_topic: entity_topic,
    entity_level: entity_level,
    grant_field_id: grant_field_id,
  };
  const response = await axios.post(url, param);
  const data: ImpactViewTypes.ImpactEntityViewPayload = checkResponse(response, []);
  return data;
}
export async function getImpactEntityViewDirectClinicalTrialTypeDataAPI(
  grantSelection: GrantSelection,
  entity_topic: string,
  entity_level: string,
  grant_field_id: string
): Promise<ImpactViewTypes.ImpactEntityViewPayload>  {
  const url = `${API}/get_impact_entity_view_direct_clinical_trial_type_data`;
  const param = {
    query_id: grantSelection.query_id,
    entity_topic: entity_topic,
    entity_level: entity_level,
    grant_field_id: grant_field_id,
  };
  const response = await axios.post(url, param);
  const data: ImpactViewTypes.ImpactEntityViewPayload = checkResponse(response, []);
  return data;
}
export async function getImpactEntityViewIndirectPatentDataAPI(
  grantSelection: GrantSelection,
  entity_topic: string,
  entity_level: string,
  grant_field_id: string
): Promise<ImpactViewTypes.ImpactEntityViewPayload>  {
  const url = `${API}/get_impact_entity_view_indirect_patent_data`;
  const param = {
    query_id: grantSelection.query_id,
    entity_topic: entity_topic,
    entity_level: entity_level,
    grant_field_id: grant_field_id,
  };
  const response = await axios.post(url, param);
  const data: ImpactViewTypes.ImpactEntityViewPayload = checkResponse(response, []);
  return data;
}
export async function getImpactEntityViewIndirectClinicalTrialDataAPI(
  grantSelection: GrantSelection,
  entity_topic: string,
  entity_level: string,
  grant_field_id: string
): Promise<ImpactViewTypes.ImpactEntityViewPayload>  {
  const url = `${API}/get_impact_entity_view_indirect_clinical_trial_data`;
  const param = {
    query_id: grantSelection.query_id,
    entity_topic: entity_topic,
    entity_level: entity_level,
    grant_field_id: grant_field_id,
  };
  const response = await axios.post(url, param);
  const data: ImpactViewTypes.ImpactEntityViewPayload = checkResponse(response, []);
  return data;
}
export async function getImpactEntityViewIndirectClinicalTrialTypeDataAPI(
  grantSelection: GrantSelection,
  entity_topic: string,
  entity_level: string,
  grant_field_id: string
): Promise<ImpactViewTypes.ImpactEntityViewPayload>  {
  const url = `${API}/get_impact_entity_view_indirect_clinical_trial_type_data`;
  const param = {
    query_id: grantSelection.query_id,
    entity_topic: entity_topic,
    entity_level: entity_level,
    grant_field_id: grant_field_id,
  };
  const response = await axios.post(url, param);
  const data: ImpactViewTypes.ImpactEntityViewPayload = checkResponse(response, []);
  return data;
}
export async function getImpactEntityViewIndirectPolicyDataAPI(
  grantSelection: GrantSelection,
  entity_topic: string,
  entity_level: string,
  grant_field_id: string
): Promise<ImpactViewTypes.ImpactEntityViewPayload>  {
  const url = `${API}/get_impact_entity_view_indirect_policy_data`;
  const param = {
    query_id: grantSelection.query_id,
    entity_topic: entity_topic,
    entity_level: entity_level,
    grant_field_id: grant_field_id,
  };
  const response = await axios.post(url, param);
  const data: ImpactViewTypes.ImpactEntityViewPayload = checkResponse(response, []);
  return data;
}
export async function getImpactEntityViewIndirectPolicySourceCountryDataAPI(
  grantSelection: GrantSelection,
  entity_topic: string,
  entity_level: string,
  grant_field_id: string
): Promise<ImpactViewTypes.ImpactEntityViewPayload>  {
  const url = `${API}/get_impact_entity_view_indirect_policy_source_country_data`;
  const param = {
    query_id: grantSelection.query_id,
    entity_topic: entity_topic,
    entity_level: entity_level,
    grant_field_id: grant_field_id,
  };
  const response = await axios.post(url, param);
  const data: ImpactViewTypes.ImpactEntityViewPayload = checkResponse(response, []);
  return data;
}
export async function getImpactEntityViewIndirectPolicySourceTitleDataAPI(
  grantSelection: GrantSelection,
  entity_topic: string,
  entity_level: string,
  grant_field_id: string
): Promise<ImpactViewTypes.ImpactEntityViewPayload>  {
  const url = `${API}/get_impact_entity_view_indirect_policy_source_title_data`;
  const param = {
    query_id: grantSelection.query_id,
    entity_topic: entity_topic,
    entity_level: entity_level,
    grant_field_id: grant_field_id,
  };
  const response = await axios.post(url, param);
  const data: ImpactViewTypes.ImpactEntityViewPayload = checkResponse(response, []);
  return data;
}
export async function getImpactEntityViewIndirectNewsfeedDataAPI(
  grantSelection: GrantSelection,
  entity_topic: string,
  entity_level: string,
  grant_field_id: string
): Promise<ImpactViewTypes.ImpactEntityViewPayload>  {
  const url = `${API}/get_impact_entity_view_indirect_newsfeed_data`;
  const param = {
    query_id: grantSelection.query_id,
    entity_topic: entity_topic,
    entity_level: entity_level,
    grant_field_id: grant_field_id,
  };
  const response = await axios.post(url, param);
  const data: ImpactViewTypes.ImpactEntityViewPayload = checkResponse(response, []);
  return data;
}

// Mainview
export async function getMainViewlayoutOptimizationParamsAPI(params: any): Promise<any> {
  const url = `${API}/get_mainview_layout_optimization_params`;
  const response = await axios.post(url, params);
  const data: MainViewTypes.MainViewLayoutOptimizationParams = checkResponse(response, []);
  return data;
}

// Main view data: streamed with the progress manager (SSE)
export async function getMainViewDataAPI(
  fieldLevelDict: InteractionTypes.UIParamFieldLevelRangeDict,
  grantSelection: GrantSelection,

  // Callback functions for streaming output progress manager
  onProgress?: (msg: string) => void,
  onDone?: () => void,
): Promise<any> {
  const url = `${API}/get_mainview_data`;
  if (grantSelection.num_grants === 0) return;

  const reqId = uuid(); // New: unique ID for this request

  // ✅ If you have a dedicated PROGRESS root URL, use it for better stability (gets its own connection pool)
  const progressURL = `${API}/progress/${reqId}`;

  // Open SSE (singleton): close the old one first, then create a new one
  let closeStream = openProgressStream(progressURL, {
    onOpen: () => {
      // Update the label as soon as the handshake succeeds, no need to wait for the first progress message
      onProgress?.('Connected. Starting...');
    },
    onMessage: (payload) => {
      if (payload?.type === 'progress' && typeof payload?.message === 'string') {
        onProgress?.(payload.message);
      } else if (payload?.type === 'done') {
        onDone?.();
        // Close once done is received
        if (closeStream) { closeStream(); closeStream = null as any; }
      }
    },
    onError: () => {
      // Also close on SSE error to avoid holding the connection
      if (closeStream) { closeStream(); closeStream = null as any; }
    },
  });
  // Send the computation request (with req_id)
  try {
    const param = {
      req_id: reqId,
      field_level_dict: fieldLevelDict,
      query_id: grantSelection.query_id,
    };
    const response = await axios.post(url, param);
    const data = checkResponse(response, []);
    return data;
  } catch (err) {
    // Close SSE if the POST fails
    if (closeStream) { closeStream(); closeStream = null as any; }
    throw err;
  } finally {
    // Double safety: close it here if it is still open
    if (closeStream) { closeStream(); closeStream = null as any; }
  }
}

// One "impact node x grant group" word cloud, computed on demand by the backend
export async function getNodeGroupWordleAPI(
  query: MainViewTypes.NodeGroupWordleQuery
): Promise<MainViewTypes.NodeGroupWordleResponse> {
  const url = `${API}/get_node_group_wordle`;
  try {
    const response = await axios.get(url, {
      params: {
        req_id: query.reqId,
        flow: query.flow,
        impact_type: query.impactType,
        entity: query.entity,
        field_code: query.fieldCode,
        grant_group: query.grantGroup,
      },
      validateStatus: (status) => status === 200 || status === 410, // 410: the cells of this main view request expired
    });
    return response.data as MainViewTypes.NodeGroupWordleResponse;
  } catch (err) {
    console.error('getNodeGroupWordleAPI() failed', err);
    return { status: 'error' };
  }
}

export async function getMainViewImpactSummaryTableDataAPI(
  grantSelection: GrantSelection
): Promise<MainViewTypes.ImpactSummaryViewData> {
  const url = `${API}/get_mainview_summary_table_data`;
  const param = {
    query_id: grantSelection.query_id,
  };

  const response = await axios.post(url, param);
  const data: MainViewTypes.ImpactSummaryViewData = checkResponse(response, []);
  return data;
}

// Request time limits: side views 120 s, the main view (Impact Landscape View) 3 min.
// Only a last resort: the backend itself reconnects to BigQuery after 15 s without a response.
const SIDE_VIEW_TIMEOUT_MS = 120 * 1000;
const MAIN_VIEW_TIMEOUT_MS = 180 * 1000;
const SIDE_VIEW_PATHS = [
  '/get_grant_view_data',          // Grant View
  '/get_predicted_grants',         // PI View (prediction)
  '/get_pi_view_',                 // PI View (statistics, card lists, university list)
  '/get_impact_statistics_view_data', // Impact Type View
  '/get_impact_entity_view_',      // Impact Entity View
];
const MAIN_VIEW_PATHS = [
  '/get_mainview_data',
  '/get_mainview_layout_optimization_params',
  '/get_mainview_summary_table_data',
  '/get_node_group_wordle',
];
// View names for the time-limit warning
const VIEW_NAME_BY_PATH: [string, string][] = [
  ['/get_mainview_', 'Impact Landscape View'],
  ['/get_node_group_wordle', 'Impact Landscape View'],
  ['/get_grant_view_data', 'Grant View'],
  ['/get_pi_view_', 'PI View'],
  ['/get_predicted_grants', 'PI View'],
  ['/get_impact_statistics_view_data', 'Impact Type View'],
  ['/get_impact_entity_view_', 'Impact Entity View'],
];
function timedOutViewName(url: string): string {
  return VIEW_NAME_BY_PATH.find(([p]) => url.includes(p))?.[1] ?? 'Data';
}
// First time-out: tell the user it is being retried (one message per view, since
// several requests of the same view may time out together)
function showRetryingNotice(url: string) {
  const view = timedOutViewName(url);
  message.loading({
    key: `request-timeout-${view}`,
    content: `${view} took too long to load. Now trying again...`,
    duration: 3,
  });
}
// The retry timed out as well
function showTimeoutWarning(url: string) {
  const view = timedOutViewName(url);
  message.warning({
    key: `request-timeout-${view}`,
    content: `${view} took too long to load. Please try again.`,
    duration: 6,
  });
}
function requestTimeoutMs(url: string): number | undefined {
  if (MAIN_VIEW_PATHS.some(p => url.includes(p))) return MAIN_VIEW_TIMEOUT_MS;
  if (SIDE_VIEW_PATHS.some(p => url.includes(p))) return SIDE_VIEW_TIMEOUT_MS;
  return undefined;
}

axios.interceptors.request.use((config) => {
  // Time limits, so a request the backend never answers stops the view's loading spinner
  if (!config.timeout) {
    const timeout = requestTimeoutMs(config.url || '');
    if (timeout) config.timeout = timeout;
  }
  return config;
});

// The error is still passed on, so every caller can handle a failed request.
axios.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    // Our own time limit ran out (see requestTimeoutMs)
    // Retry once automatically; warn only if the retry times out too
    if (error?.code === 'ECONNABORTED' && error?.config?.timeout && requestTimeoutMs(error?.config?.url || '')) {
      const config = error.config;
      if (!config.__timeoutRetried) {
        config.__timeoutRetried = true;
        showRetryingNotice(config.url);
        return axios(config);
      }
      showTimeoutWarning(config.url);
    }
    // The backend no longer knows this query id (kept for 7 days)
    if (status === 410 && error?.response?.data?.message) {
      message.warning({ key: 'query-expired', content: error.response.data.message, duration: 6 });
    }
    return Promise.reject(error);
  }
);
