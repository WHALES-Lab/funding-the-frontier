import { FunctionComponent as FC } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { bindActionCreators } from 'redux';
import { Button, Dropdown } from 'antd';
import type { MenuProps } from 'antd';
import { CheckOutlined, DownOutlined } from '@ant-design/icons';
import _ from 'lodash';

import { actionCreators, State } from '../../../../state';
import { InteractionTypes, MainViewTypes } from '../../../../types/data';
import { CitationFlowType } from '../../../../types/data.global';
import { switchTopicLevel } from '../../MainView/switchTopicLevel';

/**
 * Topic level picker of the main view (impact type -> level); a click applies the level at once.
 * Historical Facts: every level. Investment Recommendation: only levels with prediction results (see predictionTopicCheck.ts).
 */

// Same level options as the right-click menu of the main view
const ENTITY_LEVEL_OPTIONS: { entity: string, label: string, levels: string[] }[] = [
  { entity: 'paper', label: 'Paper', levels: ['L0', 'L1', 'L2', 'L3', 'L4'] },
  { entity: 'patent', label: 'Patent', levels: ['L0', 'L1', 'L2'] },
  { entity: 'clinical_trial', label: 'Clinical trial', levels: ['L0', 'L1', 'L2', 'L3', 'L4', 'L5', 'L6'] },
  { entity: 'policy', label: 'Policy', levels: ['L0', 'L1', 'L2', 'L3', 'L4'] },
  { entity: 'newsfeed', label: 'News', levels: ['L0', 'L1'] },
];
const ENTITIES_AGGREGATING_COARSER_LEVELS = ['patent', 'clinical_trial'];

const levelNumber = (level: string): number => Number(level.slice(1));
const lowestLevel = (levels: string[] | undefined): string => (levels && levels.length > 0) ? levels[levels.length - 1] : 'L0';
const levelsUpTo = (level: string): string[] => _.range(levelNumber(level) + 1).map((l) => `L${l}`);

// Levels offered for one impact type in the current mode
const levelOptions = (
  entity: string,
  allLevels: string[],
  currentLevel: string,
  isPredictionMode: boolean,
  predictionLevel: string | null | undefined
): string[] => {
  if (!isPredictionMode) return allLevels;
  if (entity === 'newsfeed' || !predictionLevel) return [currentLevel];
  const predicted = ENTITIES_AGGREGATING_COARSER_LEVELS.includes(entity)
    ? allLevels.filter((l) => levelNumber(l) <= levelNumber(predictionLevel))
    : [predictionLevel];
  return _.sortBy(_.uniq([...predicted, currentLevel]), levelNumber);
};

const TopicLevelPicker: FC = () => {
  const dispatch = useDispatch();
  const allActions = bindActionCreators(actionCreators, dispatch) as unknown as { [name: string]: (...args: any[]) => any };

  const fieldLevelRange: InteractionTypes.UIParamFieldLevelRangeDict = useSelector((state: State) => state.uiReducer?.fieldLevelRange) as InteractionTypes.UIParamFieldLevelRangeDict;
  const citationFlowType: string = useSelector((state: State) => state.uiReducer?.citationFlowType) as string;
  const impactType: string = useSelector((state: State) => state.uiReducer?.impactType) as string;
  const predictionInfo: MainViewTypes.PredictionInfo | undefined = useSelector((state: State) => state.dataReducer?.mainviewDataDict?.predictionDataDict?.prediction_info) as MainViewTypes.PredictionInfo | undefined;
  const isPredictionMode = citationFlowType === CitationFlowType.PREDICTION;

  const items: MenuProps['items'] = ENTITY_LEVEL_OPTIONS.map(({ entity, label, levels }) => {
    const currentLevel = lowestLevel(fieldLevelRange[entity]);
    const predictionLevel = predictionInfo?.levels?.[entity];
    const options = levelOptions(entity, levels, currentLevel, isPredictionMode, predictionLevel);
    return {
      key: entity,
      label: `${label}: ${currentLevel}`,
      popupClassName: 'topic-level-menu', // Level submenu: same text size as the Select dropdowns
      children: [
        ...options.map((level) => ({
          key: `${entity}|${level}`,
          icon: level === currentLevel ? <CheckOutlined /> : <span className="topic-level-check-placeholder" />,
          label: (isPredictionMode && level === predictionLevel) ? `${level} (prediction model)` : level,
        })),
        ...((isPredictionMode && entity === 'newsfeed')
          ? [{ key: 'newsfeed|note', disabled: true, label: 'Prediction is not level-specific' }]
          : []),
      ],
    };
  });

  const handleMenuClick: MenuProps['onClick'] = ({ key }) => {
    const [entity, level] = String(key).split('|');
    if (!level || level === 'note' || level === lowestLevel(fieldLevelRange[entity])) return;
    const newFieldLevelRange = _.cloneDeep(fieldLevelRange);
    newFieldLevelRange[entity] = levelsUpTo(level);
    switchTopicLevel(allActions, newFieldLevelRange, citationFlowType, impactType); // Current mode only
  };

  return (
    <Dropdown
      trigger={['click']}
      placement="bottomRight"
      rootClassName="topic-level-menu"
      menu={{ items, onClick: handleMenuClick, rootClassName: 'topic-level-menu' } as MenuProps}
    >
      <Button size="small" className="topic-level-picker-button" aria-label="Topic level of each impact type">
        Topic level <DownOutlined />
      </Button>
    </Dropdown>
  );
};

export default TopicLevelPicker;
