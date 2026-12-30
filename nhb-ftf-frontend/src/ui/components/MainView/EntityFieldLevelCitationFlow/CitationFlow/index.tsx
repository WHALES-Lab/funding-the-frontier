import { FunctionComponent as FC } from 'react';
import { useSelector } from 'react-redux'; // To call action creators
import { State } from '../../../../../state';
import _ from 'lodash';
import * as d3 from 'd3';
import './index.scss';

import { MainViewTypes } from '../../../../../types/data';

interface CitationFlowProps {
  linkPathList: MainViewTypes.CitationFlowPathUnit[];
  nodePositionList: MainViewTypes.NodePosition[];
  leafNodeEdgeData: any[];
}

const CitationFlow: FC<CitationFlowProps> = (props) => {

  const {
    linkPathList, leafNodeEdgeData
  } = props;

  // UI reducer
  const predictionSearchResult: MainViewTypes.PredictionSearchResult = useSelector((state: State) => state.dataReducer?.predictionSearchResult) as MainViewTypes.PredictionSearchResult;
  const isShowHistoricalFlow: boolean = useSelector((state: State) => state.uiReducer?.isShowHistoricalFlow) as boolean;
  const isShowPredictionFlow: boolean = useSelector((state: State) => state.uiReducer?.isShowPredictionFlow) as boolean;
  const topKCitationFlow: number = useSelector((state: State) => state.uiReducer?.topKCitationFlow) as number;
  const highlightedGrantFieldID: string = useSelector((state: State) => state.dataReducer?.highlightedGrantFieldNode.grantFieldID) as string;
  const highlightedImpactFieldNode: MainViewTypes.HighlightedImpactFieldNode = useSelector((state: State) => state.dataReducer?.highlightedImpactFieldNode) as MainViewTypes.HighlightedImpactFieldNode;

  // Set link scale
  const linkScale = d3.scalePow()
  // @ts-ignore
  .domain(d3.extent(leafNodeEdgeData, d => d.num_citation))
  .range([1.5, 10])
  .exponent(1);

  let linkElementList: JSX.Element[] = [];
  // 2-2 & 2-3: Move from the parent component (i.e., EntityFieldLevelCitationFlow), avoid highlighting to re-render/re-run force-bundle
  // Draw link element
  let highlightedGrantNode_linkPathList = []; // Historical flow, start from grant_field node
  let highlightedImpactFieldNode_linkPathList = []; // Prediction flow, start from impact_field node

  const getTopKLinks = (highlightedNode_linkPathList: any[]) => {
    // Group by "linkType"
    const grouped = highlightedNode_linkPathList.reduce((acc: any, cur: any) => {
      acc[cur.linkType] = acc[cur.linkType] || [];
      acc[cur.linkType].push(cur);
      return acc;
    }, {});
    const topK = Object.values(grouped).map((group: any) =>
      group.sort((a: any, b: any) => b.num_citation - a.num_citation).slice(0, topKCitationFlow)
    );
    // Concat all top K elements together in a new list
    const topKLinks = [].concat(...topK);
    return topKLinks;
  };
  if (isShowHistoricalFlow) {
    if ((highlightedGrantFieldID !== '') && (linkPathList.length > 0)) {
      // Scenario 1: start from a grant_field node, highlight its links to impact_field nodes
      // Filter this grant node's all links
      highlightedGrantNode_linkPathList = linkPathList.filter(linkData => (linkData.source === highlightedGrantFieldID));

      // Get topK link by each impact entity type
      const topKLinks = getTopKLinks(highlightedGrantNode_linkPathList);

      // Draw path
      linkElementList = linkPathList.map((linkData: any) => {
        const isHighlight = _.some(topKLinks, linkData);
        return (
          <path key={`${linkData.linkType}-${linkData.source}-${linkData.target}`}
            id={`citation-link-${linkData.source}-${linkData.target}`}
            className="citation-link citation-link-historical"
            d={linkData.path}
            stroke="#C3D4D5"
            strokeWidth={linkScale(linkData.num_citation)}
            fill="none"
            opacity={ (isHighlight) ? 0.7 : 0 }
          />
        );
      });
    } else if ((highlightedImpactFieldNode.impactFieldID !== '') && (linkPathList.length > 0)) {
      // Scenario 2: start from a impact_field node, highlight its links to grant_field nodes
      // Filter this impact node's all links
      highlightedImpactFieldNode_linkPathList = linkPathList.filter(linkData => (linkData.target === highlightedImpactFieldNode.impactFieldID));

      // Get topK link by each impact entity type
      const topKLinks = getTopKLinks(highlightedImpactFieldNode_linkPathList);

      // Draw path
      linkElementList = linkPathList.map((linkData: any) => {
        const isHighlight = _.some(topKLinks, linkData);
        return (
          <path key={`${linkData.linkType}-${linkData.source}-${linkData.target}`}
            id={`citation-link-${linkData.source}-${linkData.target}`}
            className="citation-link citation-link-historical"
            d={linkData.pathFromTarget}
            stroke="#C3D4D5"
            strokeWidth={linkScale(linkData.num_citation)}
            fill="none"
            opacity={ (isHighlight) ? 0.5 : 0 }
          />
        );
      });
    }
  } else if (isShowPredictionFlow) {
    if ((highlightedImpactFieldNode.impactFieldID !== '') && (linkPathList.length > 0)) {
    // Filter out all links, based on selected impact entity field node
    highlightedImpactFieldNode_linkPathList = linkPathList.filter(linkData => predictionSearchResult.fieldIDList.includes(linkData.target));

    // Filter topK links
    const topKLinks = _.take(_.orderBy(highlightedImpactFieldNode_linkPathList, ['num_citation'], ['desc']), topKCitationFlow);

    // Draw path
    // The prediction flow width does not need scaling, because there is no num_citation dimension; only the grant_field size can represent the number of grants
    linkElementList = linkPathList.map((linkData: any) => {
      const isHighlight = _.some(topKLinks, linkData);
      return <path
        key={`${linkData.linkType}-${linkData.source}-${linkData.target}`}
        id={`citation-link-${linkData.source}-${linkData.target}`}
        d={linkData.pathFromTarget}
        className="citation-link citation-link-predicted"
        stroke="#AE7BAC"
        strokeWidth={1.5}
        strokeDasharray={'6 12'}
        fill="none"
        opacity={ (isHighlight) ? 0.95 : 0 }
                />;
    });
    }
  }

  return (
    <g className="citation-flow-g">
      {linkElementList}
    </g>
  );
};

export default CitationFlow;
