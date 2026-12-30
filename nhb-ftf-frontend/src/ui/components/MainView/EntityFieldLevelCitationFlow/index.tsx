import React, { FunctionComponent as FC, useEffect, useMemo, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux'; // To call Action Creators
import { bindActionCreators } from 'redux';
import { actionCreators, State } from '../../../../state';
import _ from 'lodash';
import './index.scss';

import { ImpactType } from '../../../../types/data.global';
import { MainViewTypes } from '../../../../types/data';
import CitationFlow from './CitationFlow';
import { selectReady, selectGraphInputs } from './selectors';
import { getControlPoints, toBundledPath, BundleNode } from '../util/hierarchicalEdgeBundling';

interface EntityFieldLevelCitationFlowProps {
  entityFieldGraphData: any;
}

const EntityFieldLevelCitationFlow: FC<EntityFieldLevelCitationFlowProps> = (props) => {

  const {
    entityFieldGraphData,
  } = props;

  const dispatch = useDispatch();
  const {
    updateNodePositionList
  } = bindActionCreators(actionCreators, dispatch);

  const ready = useSelector(selectReady);
  const { leaf, centers, fieldData, grants } = useSelector(selectGraphInputs);

  const updatedEntityFieldData = fieldData;
  const leafNodePositionList = leaf;
  const bubbleTreemapEntityTypeCenterXYList = centers;
  const grantNodePositionList = grants;

  // Data reducer
  // Data

  // UI reducer
  // Grant glyph group anchor: the grant node of the entity-type layout, the same point GrantTypeNode
  // translates the glyphs to. Not uiReducer.grantTypeNodeTransformXY: that one follows the SVG
  // size, so after a width change the links started away from the glyphs.
  const entityTypeLayoutData: any = useSelector((state: State) => state.dataReducer?.entityTypeLayoutData) as any;
  const grantAnchorNode = entityTypeLayoutData?.nodes?.find((node: MainViewTypes.EntityTypeNode) => node.id === 'grant');
  const grantAnchorX: number = grantAnchorNode?.x || 0;
  const grantAnchorY: number = grantAnchorNode?.y || 0;
  const impactStatisticsTypeList: string[] = useSelector((state: State) => state.uiReducer?.impactStatisticsTypeList) as string[];
  const impactType: string = useSelector((state: State) => state.uiReducer?.impactType) as string;
  const bundlingStrength: number = useSelector((state: State) => state.uiReducer?.bundlingStrength) as number;

  // Render counter (to check unnecessary re-renders)
  const renders = useRef(0);
  renders.current += 1;

  // useMemo keeps the references stable
  // These selectors are recommended to be used with shallowEqual (see end of file)
  const entityTypeList = useMemo(() => impactStatisticsTypeList, [impactStatisticsTypeList]);

  // useMemo keeps the references stable
  // Compute mainviewDataLink (filtered version)
  const mainviewDataLink = useMemo(() => {
    if (_.isEmpty(entityFieldGraphData)) return null;
    const parts = impactType.split('_');
    const impactTypeRefined = parts.slice(0, 2).join('_');

    let mv: any;
    if (impactType === ImpactType.INDIRECT_IMPACT_FOLDED) {
      let node_IndirectImpact_folded = _.omit(entityFieldGraphData[impactTypeRefined].node, 'paper');
      mv = {
        node: node_IndirectImpact_folded,
        link: entityFieldGraphData[impactTypeRefined].link.folded,
        grant_field_level_data: entityFieldGraphData[impactTypeRefined].grant_field_level_data,
      };
    } else if (impactType === ImpactType.DIRECT_IMPACT) {
      mv = entityFieldGraphData[impactType];
    }

    let link = mv?.link;
    if (!link) return null;

    const list = entityTypeList;
    if (impactType === ImpactType.DIRECT_IMPACT) {
      const keys = list.map(e => `grant-${e}`);
      link = _.pick(link, keys);
    } else if (impactType === ImpactType.INDIRECT_IMPACT_FOLDED) {
      const keys = list.map(e => `grant-${e}`);
      link = _.pick(link, keys);
    } else {
      const keys = [...list.map(e => `paper-${e}`), 'grant-paper'];
      link = _.pick(link, keys);
    }
    return link;
  }, [
    entityFieldGraphData, impactType, entityTypeList,
  ]);

  // Compute node coordinates from redux/state (stable references)
  const nodePositionList: MainViewTypes.NodePosition[] = useMemo(() => {
    if (!leafNodePositionList?.length || !bubbleTreemapEntityTypeCenterXYList?.length || !updatedEntityFieldData?.length) {
      return [];
    }

    const centersByEntity = new Map(
      bubbleTreemapEntityTypeCenterXYList.map(d => [d.entityType, d.center])
    );

    const pos: MainViewTypes.NodePosition[] = [];

    // Impact leaf nodes
    leafNodePositionList.forEach((n) => {
      const et = n.data.entityType;
      const center = centersByEntity.get(et);
      if (!center) return;

      const etNode = updatedEntityFieldData.find(e => e.id === et || e.name === et);
      if (!etNode) return;

      pos.push({
        id: n.data.name,
        x: n.x + (-center.x + etNode.x),
        y: n.y + (-center.y + etNode.y),
        r: n.r,
        data: n.data,
      });
    });

    // Grant nodes
    grantNodePositionList.forEach((g) => {
      pos.push({
        id: g.grant_field_code,
        x: g.x + grantAnchorX,
        y: g.y + grantAnchorY,
        r: g.radius,
        data: {
          name: g.grant_field_code,
          value: -1,
          entityType: 'grant',
        },
      });
    });

    return pos;
  }, [
    leafNodePositionList,
    bubbleTreemapEntityTypeCenterXYList,
    updatedEntityFieldData,
    grantNodePositionList,
    grantAnchorX,
    grantAnchorY,
  ]);

  // Compute edges from backend link data (stable references)
  const leafNodeEdgeData: any[] = useMemo(() => {
    if (!mainviewDataLink) return [];
    const edges: any[] = [];

    _.forEach(mainviewDataLink, (linkTypeData: any, linkType: string) => {
      let list: any[] = linkTypeData.edge_list || [];
      list = list.map(l => ({
        ...l,
        linkType,
      }));
      edges.push(...list);
    });

    // Normalize to string IDs and attach value
    return edges.map(item => ({
      ...item,
      value: item.num_citation,
      source: typeof item.source === 'string' ? item.source : Math.floor(item.source).toString(),
      target: typeof item.target === 'string' ? item.target : Math.floor(item.target).toString(),
    }));
  }, [mainviewDataLink]);

  // Control points of the edge bundling (only when dependencies change; no SVG-size dependency)
  const bundledLinks = useMemo(() => {
    if (!ready) return [];
    const nodes: BundleNode[] = nodePositionList.map(n => ({
      id: n.id, x: n.x, y: n.y, group: n.data.entityType, ancestors: n.data.ancestors ?? [],
    }));
    const nodeByKey = new Map(nodes.map(n => [`${n.group}|${n.id}`, n]));

    // While the main view is being re-computed (e.g. after a topic level change), links may already refer to topics
    // whose position is not computed yet: these are skipped. In a finished layout nothing is dropped.
    const drawable = leafNodeEdgeData.flatMap((link) => {
      const [sourceGroup, targetGroup] = link.linkType.split('-'); // E.g. grant-clinical_trial
      const source = nodeByKey.get(`${sourceGroup}|${link.source}`);
      const target = nodeByKey.get(`${targetGroup}|${link.target}`);
      return source && target ? [{ link, source, target }] : [];
    });
    if (drawable.length !== leafNodeEdgeData.length) {
      console.warn(`EntityFieldLevelCitationFlow: ${leafNodeEdgeData.length - drawable.length} link(s) without node position skipped`);
    }

    const fromSource = getControlPoints(nodes, drawable.map(({ source, target }) => ({ root: source, target })));
    const fromTarget = getControlPoints(nodes, drawable.map(({ source, target }) => ({ root: target, target: source })));
    return drawable.map(({ link }, i) => ({ link, fromSource: fromSource[i], fromTarget: fromTarget[i] }));
  }, [ready, nodePositionList, leafNodeEdgeData]);

  // Renderable paths: the only part that depends on the bundling strength
  const linkPathList: MainViewTypes.CitationFlowPathUnit[] = useMemo(() => bundledLinks.map(({ link, fromSource, fromTarget }) => ({
    path: toBundledPath(fromSource, bundlingStrength),
    pathFromTarget: toBundledPath(fromTarget, bundlingStrength),
    num_citation: link.num_citation,
    source: link.source,
    target: link.target,
    linkType: link.linkType,
  })), [bundledLinks, bundlingStrength]);

  // Sync node positions back to redux (only when nodePositionList actually changes)
  const prevNodePosRef = useRef<MainViewTypes.NodePosition[]>();
  useEffect(() => {
    if (nodePositionList.length === 0) return;
    if (_.isEqual(prevNodePosRef.current, nodePositionList)) return;
    prevNodePosRef.current = nodePositionList;
    updateNodePositionList(nodePositionList);
  }, [nodePositionList, updateNodePositionList]);

  return (
    <>
      <CitationFlow linkPathList={linkPathList} nodePositionList={nodePositionList} leafNodeEdgeData={leafNodeEdgeData}/>
    </>
  );
};

function areEqual(prev: EntityFieldLevelCitationFlowProps, next: EntityFieldLevelCitationFlowProps) {
  return prev.entityFieldGraphData === next.entityFieldGraphData;
}
export default React.memo(EntityFieldLevelCitationFlow, areEqual);
