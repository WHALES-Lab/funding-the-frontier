import React from 'react';
import { Modal, message } from 'antd';
import { ExclamationCircleFilled, InfoCircleFilled } from '@ant-design/icons';
import _ from 'lodash';
import { InteractionTypes, MainViewTypes } from '../../../../types/data';

/**
 * Prediction mode: checks before showing the prediction of a clicked topic. Each model predicts at one level:
 * paper / policy: the main view level must equal it; patent / clinical trial: a finer level is a mismatch;
 * newsfeed: no level check, only a note.
 */

export type PredictionTopicCheckResult =
  | { kind: 'ok' }
  | { kind: 'newsfeed' }
  | { kind: 'levelMismatch', currentLevel: string, predictionLevel: string }
  | { kind: 'notCovered' }

const ENTITIES_REQUIRING_EQUAL_LEVEL = ['paper', 'policy'];
const ENTITY_LABELS: { [entity: string]: string } = {
  paper: 'Paper',
  patent: 'Patent',
  clinical_trial: 'Clinical trial',
  policy: 'Policy',
  newsfeed: 'News',
};

const levelNumber = (level: string): number => Number(level.slice(1));

// Static dialogs / messages are rendered outside the app's ConfigProvider: use the app theme explicitly
// (icon: --ui-accent; buttons: see `.ftf-themed-confirm` in MainView/index.scss)
const themedInfoIcon = () => React.createElement(InfoCircleFilled, { style: { color: 'var(--ui-accent)' } });
const themedWarningIcon = () => React.createElement(ExclamationCircleFilled, { style: { color: 'var(--ui-accent)' } });

// Same rules as the backend (`calc_prediction_data`): does this topic have a prediction column (or predicted sub-topics)?
const isTopicCovered = (impactEntity: string, fieldID: string, predictedFields: string[]): boolean => {
  if (impactEntity === 'paper') {
    return predictedFields.includes(fieldID.split('-').slice(-1)[0]); // Paper ids: "L0-L1" -> the predicted L1 id
  }
  if (predictedFields.includes(fieldID)) {
    return true;
  }
  if (impactEntity === 'clinical_trial') {
    return predictedFields.some((f) => f.startsWith(`${fieldID}.`));
  }
  if (impactEntity === 'patent') {
    return predictedFields.some((f) => f.startsWith(fieldID));
  }
  return false;
};

export const checkPredictionTopic = (
  predictionInfo: MainViewTypes.PredictionInfo | undefined,
  impactTypeRefined: string, // 'direct_impact' | 'indirect_impact'
  impactEntity: string,
  fieldID: string,
  fieldLevelRange: InteractionTypes.UIParamFieldLevelRangeDict,
): PredictionTopicCheckResult => {
  if (impactEntity === 'newsfeed') {
    return { kind: 'newsfeed' };
  }
  const predictionLevel = predictionInfo?.levels?.[impactEntity];
  const currentLevels = fieldLevelRange[impactEntity];
  if (!predictionInfo || !predictionLevel || !currentLevels || currentLevels.length === 0) {
    return { kind: 'ok' }; // No info: keep the previous behaviour
  }
  const currentLevel = currentLevels[currentLevels.length - 1];

  const isMismatch = ENTITIES_REQUIRING_EQUAL_LEVEL.includes(impactEntity)
    ? levelNumber(currentLevel) !== levelNumber(predictionLevel)
    : levelNumber(currentLevel) > levelNumber(predictionLevel);
  if (isMismatch) {
    return { kind: 'levelMismatch', currentLevel, predictionLevel };
  }

  const predictedFields = predictionInfo.fields?.[impactTypeRefined]?.[impactEntity];
  if (predictedFields && !isTopicCovered(impactEntity, fieldID, predictedFields)) {
    return { kind: 'notCovered' };
  }
  return { kind: 'ok' };
};

// News: the model only predicts "cited by news or not", so every news topic shows the same predicted grants
export const showNewsfeedPredictionNote = () => {
  message.info({
    key: 'newsfeed-prediction-note',
    icon: themedInfoIcon(),
    content: 'The news prediction model only predicts whether a grant will be cited by news media, so every news topic shows the same overall pattern (no breakdown by country or outlet).',
    duration: 6,
  });
};

export const showTopicNotCoveredNote = () => {
  message.info({
    key: 'topic-not-covered-note',
    icon: themedInfoIcon(),
    content: 'This topic has too few samples to train the prediction model, so no prediction is made for it.',
    duration: 5,
  });
};

// Ask whether to switch this impact entity (only this one) to the prediction level, in the current (prediction) mode
export const confirmSwitchToPredictionLevel = (
  impactEntity: string,
  currentLevel: string,
  predictionLevel: string,
  fieldLevelRange: InteractionTypes.UIParamFieldLevelRangeDict,
  onSwitch: (newFieldLevelRange: InteractionTypes.UIParamFieldLevelRangeDict) => void, // See switchTopicLevel.ts
) => {
  const label = ENTITY_LABELS[impactEntity] ?? impactEntity;
  Modal.confirm({
    className: 'ftf-themed-confirm',
    icon: themedWarningIcon(),
    title: `${label} topics are predicted at level ${predictionLevel}`,
    content: `${label} topics are shown at level ${currentLevel}, where no prediction is available because there is too little training data to train the prediction model at this level. Switch ${label.toLowerCase()} topics to level ${predictionLevel} in this mode? Other impact types are not changed.`,
    okText: `Switch to ${predictionLevel}`,
    cancelText: 'Cancel',
    onOk: () => {
      const newFieldLevelRange = _.cloneDeep(fieldLevelRange);
      newFieldLevelRange[impactEntity] = _.range(levelNumber(predictionLevel) + 1).map((level) => `L${level}`);
      onSwitch(newFieldLevelRange);
    },
    onCancel: () => {
      message.info({
        key: 'level-mismatch-note',
        icon: themedInfoIcon(),
        content: `No prediction is available for ${label.toLowerCase()} topics at level ${currentLevel}.`,
        duration: 4,
      });
    },
  });
};
