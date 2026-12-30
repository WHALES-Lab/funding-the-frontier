import { FunctionComponent as FC } from 'react';
import { useDispatch, useSelector } from 'react-redux'; // To call action creators
import { bindActionCreators } from 'redux';
import { actionCreators, State } from '../../../../state';

import _ from 'lodash';
import './index.scss';

import { InteractionTypes } from '../../../../types/data';
import { switchTopicLevel } from '../../MainView/switchTopicLevel';

interface ContextMenuProps {
}

const ContextMenu: FC<ContextMenuProps> = (props) => {

  const dispatch = useDispatch();
  const allActions = bindActionCreators(actionCreators, dispatch) as unknown as { [name: string]: (...args: any[]) => any }; // For switchTopicLevel
  const citationFlowType: string = useSelector((state: State) => state.uiReducer?.citationFlowType) as string;
  const impactType: string = useSelector((state: State) => state.uiReducer?.impactType) as string;

  // Data reducer

  // UI reducer
  const fieldLevelRangeRaw: InteractionTypes.UIParamFieldLevelRangeDict = useSelector((state: State) => state.uiReducer?.fieldLevelRange) as InteractionTypes.UIParamFieldLevelRangeDict;
  const contextMenuImpactEntity: string = useSelector((state: State) => state.uiReducer?.contextMenuImpactEntity) as string;
  const isShowContextMenu: boolean = useSelector((state: State) => state.uiReducer?.isShowContextMenu) as boolean;
  const contextMenuPosition: { left: number, top: number } = useSelector((state: State) => state.uiReducer?.contextMenuPosition) as { left: number, top: number };

  // Set variables
  const contextMenuOpacity: number = (isShowContextMenu) ? 1 : 0;

  // Event handlers
  const handleMouseOnClick = (e: MouseEvent, id: string) => {
    const parts = id.split('-');
    const impactEntity: string = parts[0];
    const fieldLevel: string = parts[1];

    let fieldLevelRange: InteractionTypes.UIParamFieldLevelRangeDict = _.cloneDeep(fieldLevelRangeRaw);
    const levelNum = +fieldLevel[1];
    fieldLevelRange[impactEntity] = _.range(levelNum + 1).map((level) => `L${level}`);
    // Clear the previous layout first, then change the level (see switchTopicLevel.ts)
    switchTopicLevel(allActions, fieldLevelRange, citationFlowType, impactType);

  };

  // Component elements
  let focusedLevelDivElementList: JSX.Element[] = [];
  if (contextMenuImpactEntity === 'paper') {  // L0-L4
    focusedLevelDivElementList = ['L0', 'L1', 'L2', 'L3', 'L4'].map((level, index) => {
      return (
        <div key={index} id={`paper-${level}`} className="option-div"
          onClick={(e) => {
                const id = e.currentTarget.id;
                handleMouseOnClick(e as unknown as MouseEvent, id);
              }}
        >{level}</div>
      );
    });
  } else if (contextMenuImpactEntity === 'patent') {  // 3-levels, ['L0', 'L1', 'L2']
    focusedLevelDivElementList = ['L0', 'L1', 'L2'].map((level, index) => {
      return (
        <div key={index} id={`patent-${level}`} className="option-div"
          onClick={(e) => {
                const id = e.currentTarget.id;
                handleMouseOnClick(e as unknown as MouseEvent, id);
              }}
        >{level}</div>
      );
    });
  } else if (contextMenuImpactEntity === 'clinical_trial') {  // L0-L12
    focusedLevelDivElementList = ['L0', 'L1', 'L2', 'L3', 'L4', 'L5', 'L6'].map((level, index) => { // Only L0-L6 are listed (the levels go up to L12)
      return (
        <div key={index} id={`clinical_trial-${level}`} className="option-div"
          onClick={(e) => {
                const id = e.currentTarget.id;
                handleMouseOnClick(e as unknown as MouseEvent, id);
              }}
        >{level}</div>
      );
    });
  } else if (contextMenuImpactEntity === 'policy') {    // L0-L4
    focusedLevelDivElementList = ['L0', 'L1', 'L2', 'L3', 'L4'].map((level, index) => {
      return (
        <div key={index} id={`policy-${level}`} className="option-div"
          onClick={(e) => {
                const id = e.currentTarget.id;
                handleMouseOnClick(e as unknown as MouseEvent, id);
              }}
        >{level}</div>
      );
    });
  } else if (contextMenuImpactEntity === 'newsfeed') {  // 2-levels: 'Country', 'Outlet or Author'
    focusedLevelDivElementList = ['L0', 'L1'].map((level, index) => {
      return (
        <div key={index} id={`newsfeed-${level}`} className="option-div"
          onClick={(e) => {
                const id = e.currentTarget.id;
                handleMouseOnClick(e as unknown as MouseEvent, id);
              }}
        >{level}</div>
      );
    });
  }

  return (
    <div className="context-menu-div" style={{
      left: contextMenuPosition.left - 360,
      top: contextMenuPosition.top - 100,
      opacity: contextMenuOpacity,
      zIndex: contextMenuOpacity === 0 ? -10:10,
      width: 164,
    }} >
      <div className="context-menu-header">Zoom to field level: </div>
      <div className="context-menu-body">
        {focusedLevelDivElementList}
      </div>
    </div>
  );
};

export default ContextMenu;
